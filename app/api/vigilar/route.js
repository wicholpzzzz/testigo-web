// Kevin vigila Cerebros y City Reynosa (pedido del usuario 2-dic-2026): cron-job.org llama aquí cada 30 min y,
// si alguna de las dos páginas subió algo nuevo a Facebook, llega un aviso a la app ntfy con el enlace.
// Facebook no deja leer páginas sin sesión, así que la lectura la hace Apify (actor apify/facebook-posts-scraper,
// cobra por publicación devuelta) con el token de env APIFY_TOKEN. Solo se piden las publicaciones desde la
// revisión anterior para gastar lo mínimo. El aviso solo dice qué subieron: no copia su texto ni sus fotos.
// Uso: /api/vigilar?clave=AUTO_CLAVE  (?esperar=1 espera el resultado; ?probar=1 mira las últimas 6 h, a cualquier hora)
import { claveAuto } from "../../../lib/firma";
import { waitUntil } from "@vercel/functions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PAGINAS = [
  { nombre: "Cerebros", url: "https://www.facebook.com/cerebrosoficial", emoji: "🧠" },
  { nombre: "City Reynosa", url: "https://www.facebook.com/CityReynosa", emoji: "📍" },
];
const CADA_MIN = 30; // cada cuánto llama cron-job.org
const LIMITE = 12; // tope de publicaciones por página en cada revisión (tope de gasto)

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const dada = (q.get("clave") || "").replace(/[\s"'“”]/g, "");
  if (!claveAuto() || dada !== claveAuto()) return new Response("No autorizado", { status: 401 });
  if (!(process.env.NTFY_TEMA || "").trim()) return Response.json({ enviado: false, motivo: "falta NTFY_TEMA" });
  if (!(process.env.APIFY_TOKEN || "").trim()) return Response.json({ enviado: false, motivo: "falta APIFY_TOKEN" });

  // cron-job.org gratis corta a los 30 s; Apify tarda 1-2 min → se contesta al instante y se trabaja por detrás.
  if (q.get("esperar") !== "1") {
    waitUntil(
      vigilar(q)
        .then((r) => console.log("vigilar", JSON.stringify(r)))
        .catch(async (e) => {
          console.error("vigilar error", e);
          // Un solo aviso de falla cada 12 h: si se acaba el crédito gratis de Apify, que no llegue uno cada 30 min.
          const previos = await fetch(`https://ntfy.sh/${encodeURIComponent(tema())}/json?poll=1&since=12h`, { signal: AbortSignal.timeout(10000) })
            .then((x) => x.text()).catch(() => "");
          if (previos.includes("Kevin · no pude revisar")) return;
          const msg = String(e?.message || e);
          const credito = /\b(402|403)\b|usage|credit|limit|quota|plan/i.test(msg);
          await aviso({
            title: "👀 Kevin · no pude revisar Cerebros/City Reynosa",
            message: (credito ? "Parece que se acabó el crédito de Apify de este mes; vuelvo a revisar solo cuando se renueve.\n\n" : "") + msg.slice(0, 300),
            tags: ["warning"],
          });
        })
    );
    return Response.json({ recibido: true });
  }
  return Response.json(await vigilar(q));
}

const tema = () => (process.env.NTFY_TEMA || "").trim();
function aviso(cuerpo) {
  return fetch("https://ntfy.sh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic: tema(), ...cuerpo }),
    signal: AbortSignal.timeout(15000),
  }).catch((e) => ({ ok: false, status: String(e) }));
}

async function vigilar(q) {
  const ahora = Date.now();
  const hora = new Date(ahora - 6 * 3600e3).getUTCHours(); // CDMX
  const probar = q.get("probar") === "1";
  // Ellos publican de ~8:30 am a medianoche; de 1 a 7 am no se gasta en revisar.
  if (!probar && hora >= 1 && hora < 7) return { enviado: false, motivo: "fuera de horario (7:00 a 1:00)" };

  // Ventana: desde la revisión anterior (+5 min de traslape). Al arrancar el día (7:00) se cubre la madrugada.
  const minutos = probar ? 360 : hora === 7 ? 6 * 60 + 5 : CADA_MIN + 5;
  const desde = new Date(ahora - minutos * 60e3).toISOString().slice(0, 19);

  const r = await fetch(
    `https://api.apify.com/v2/acts/apify~facebook-posts-scraper/run-sync-get-dataset-items?timeout=240&format=json`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.APIFY_TOKEN.trim()}` },
      body: JSON.stringify({ startUrls: PAGINAS.map((p) => ({ url: p.url })), resultsLimit: LIMITE, onlyPostsNewerThan: desde, captionText: false }),
      signal: AbortSignal.timeout(270000),
    }
  );
  if (!r.ok) throw new Error(`Apify respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const items = await r.json();

  // Sin repetir: los avisos de las últimas 12 h del propio canal sirven de memoria (igual que /api/aviso).
  const previos = await fetch(`https://ntfy.sh/${encodeURIComponent(tema())}/json?poll=1&since=12h`, { signal: AbortSignal.timeout(10000) })
    .then((x) => x.text())
    .catch(() => "");
  const desdeMs = ahora - minutos * 60e3;
  const pagina = (it) => {
    const s = `${it.inputUrl || ""} ${it.facebookUrl || ""} ${it.pageName || ""}`.toLowerCase();
    return PAGINAS.find((p) => s.includes(p.url.split("/").pop().toLowerCase())) || PAGINAS.find((p) => s.includes(p.nombre.toLowerCase()));
  };
  const nuevas = (Array.isArray(items) ? items : [])
    .filter((it) => it && it.url && !it.error)
    .map((it) => ({ ...it, p: pagina(it), ms: it.timestamp ? it.timestamp * 1000 : Date.parse(it.time || "") }))
    .filter((it) => it.p && (!it.ms || it.ms >= desdeMs) && !previos.includes(it.url))
    .sort((a, b) => (b.ms || 0) - (a.ms || 0));
  if (!nuevas.length) return { enviado: false, motivo: "nada nuevo", revisadas: Array.isArray(items) ? items.length : 0, desde };

  const corto = (t, m) => (t.length > m ? t.slice(0, m - 1) + "…" : t);
  const hhmm = (ms) => (ms ? new Date(ms - 6 * 3600e3).toISOString().slice(11, 16) : "");
  const cuenta = PAGINAS.map((p) => [p, nuevas.filter((n) => n.p === p).length]).filter(([, c]) => c);
  const lineas = nuevas.slice(0, 8).map((n) => {
    const texto = (n.text || "").replace(/\s+/g, " ").trim() || "(publicación sin texto: foto o video)";
    return `${n.p.emoji} ${n.p.nombre} ${hhmm(n.ms)} · ${corto(texto, 110)}\n${n.url}`;
  });
  const top = nuevas[0];
  const res = await aviso({
    title: `👀 Kevin · ${cuenta.map(([p, c]) => `${p.nombre} subió ${c}`).join(" · ")}`,
    message: lineas.join("\n\n"),
    priority: 3,
    click: top.url,
    actions: [
      { action: "view", label: `Ver en ${top.p.nombre}`, url: top.url },
      { action: "view", label: "Abrir TESTIGO", url: process.env.URL_PUBLICA || "https://testigo-umber.vercel.app" },
    ],
  });
  return { enviado: Boolean(res.ok), estado: res.status, nuevas: nuevas.length, revisadas: items.length, desde };
}
