// Aviso por hora al celular (pedido del usuario 20-nov): cron-job.org llama aquí cada hora y se manda
// a la app ntfy (gratis, sin cuenta) un resumen de las noticias más sonadas que salieron en la última hora.
// Canal = env NTFY_TEMA (nombre secreto). Solo de 7:00 a 23:59 de CDMX. ?probar=1 manda aunque sea fuera de horario.
import { obtenerNoticias } from "../../../lib/noticias";
import { claveAuto, firmar } from "../../../lib/firma";
import { waitUntil } from "@vercel/functions";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // leer ~40 medios en frío puede pasar de 2 min (igual que /api/auto)

const EMOJI = { mexico: "🇲🇽", reynosa: "📍", deportes: "⚽", mundo: "🌎", eeuu: "🇺🇸", pop: "🎮", hollywood: "🎬", ciencia: "🔬" };

export async function GET(req) {
  const url = new URL(req.url);
  const q = url.searchParams;
  // Se toleran espacios/comillas que se cuelan al copiar la clave de Make.
  const dada = (q.get("clave") || "").replace(/[\s"'“”]/g, "");
  if (!claveAuto() || dada !== claveAuto()) return new Response("No autorizado", { status: 401 });
  if (!(process.env.NTFY_TEMA || "").trim()) return Response.json({ enviado: false, motivo: "falta NTFY_TEMA" });

  // cron-job.org (plan gratis) corta a los 30 s y desactiva la tarea si falla seguido: se contesta al instante
  // y el aviso se arma y se manda por detrás con waitUntil (@vercel/functions; con after() de Next no llegaba nada). ?esperar=1 espera el resultado (para pruebas).
  if (q.get("esperar") !== "1") {
    waitUntil((async () => {
      const t0 = Date.now();
      try {
        const r = await mandarAviso(q);
        console.log("aviso", JSON.stringify(r));
        if (q.get("probar") === "1" && !r.enviado) await avisoTexto("TESTIGO - prueba sin envio", JSON.stringify(r) + ` (${Math.round((Date.now() - t0) / 1000)} s)`);
      } catch (e) {
        console.error("aviso error", e);
        await avisoTexto("TESTIGO - el aviso fallo", String(e?.stack || e).slice(0, 600));
      }
    })());
    return Response.json({ recibido: true });
  }
  return Response.json(await mandarAviso(q));
}

async function avisoTexto(titulo, texto) {
  const tema = (process.env.NTFY_TEMA || "").trim();
  await fetch(`https://ntfy.sh/${encodeURIComponent(tema)}`, { method: "POST", headers: { Title: titulo, Tags: "warning" }, body: texto, signal: AbortSignal.timeout(10000) }).catch(() => null);
}

async function mandarAviso(q) {
  const tema = (process.env.NTFY_TEMA || "").trim();
  const ahora = Date.now();
  const hora = new Date(ahora - 6 * 3600e3).getUTCHours();
  const probar = q.get("probar") === "1";
  if (!probar && hora < 7) return ({ enviado: false, motivo: "fuera de horario (7:00 a 23:59)" });

  const desde = ahora - (probar ? 3 : 1) * 3600e3;
  // Sin repetir: se leen los avisos de las últimas 4 h del propio canal ntfy (sirve de memoria, sin base de datos)
  // y se saltan las noticias que ya salieron. Tampoco transmisiones en vivo ni notas de rutina (clima, lotería…).
  const previos = await fetch(`https://ntfy.sh/${encodeURIComponent(tema)}/json?poll=1&since=4h`, { signal: AbortSignal.timeout(10000) })
    .then((r) => r.text()).catch(() => "");
  const yaSalio = (t) => previos.includes(JSON.stringify(t.slice(0, 40)).slice(1, -1));
  const NO = /(en vivo|en directo|minuto a minuto|\blive\b|pron[oó]stico|clima (para|de hoy|hoy)|calidad del aire|hoy no circula|loter[ií]a|sorteo|hor[oó]scopo|tipo de cambio|precio del d[oó]lar)/i;
  const nuevas = (await obtenerNoticias({}))
    .filter((n) => n.fecha >= desde && n.seccion !== "opinion" && !NO.test(n.titulo) && !yaSalio(n.titulo))
    .sort((a, b) => (b.medios || 1) - (a.medios || 1) || b.fecha - a.fecha)
    .slice(0, 8);
  if (!nuevas.length) return ({ enviado: false, motivo: "sin noticias nuevas en la última hora" });

  // Diseño del aviso (pedido 20-nov, iPhone): emoji por sección, la más sonada arriba con su tarjeta TESTIGO
  // como imagen adjunta, y botones "Abrir TESTIGO" / "Ver la nota". Se publica en JSON para poder usar acentos y emojis.
  const h12 = ((hora + 11) % 12) + 1, ampm = hora < 12 ? "am" : "pm";
  const corto = (t, m) => (t.length > m ? t.slice(0, m - 1) + "…" : t);
  const [top, ...resto] = nuevas;
  const urgente = nuevas.some((n) => n.etiqueta === "URGENTE");
  const cuerpo = [
    `${urgente && top.etiqueta === "URGENTE" ? "🚨 URGENTE · " : "🔥 "}${corto(top.titulo, 150)}${(top.medios || 1) >= 2 ? ` · ${top.medios} medios` : ""}`,
    ...(resto.length ? ["", ...resto.map((n) => `${EMOJI[n.seccion] || "📰"} ${corto(n.titulo, 95)}`)] : []),
  ].join("\n");
  const pagina = process.env.URL_PUBLICA || "https://testigo-umber.vercel.app";
  // Tarjeta TESTIGO de la más sonada (firmada para que pase sin contraseña), tamaño ligero para el celular.
  const p = new URLSearchParams({ t: top.titulo, s: top.seccion, i: top.imagen || "", l: top.link, e: top.etiqueta || "", id: top.id, w: "1080" });
  p.set("firma", await firmar(p));
  const r = await fetch("https://ntfy.sh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: tema,
      title: `📰 TESTIGO · ${h12} ${ampm} · ${nuevas.length} ${nuevas.length === 1 ? "noticia" : "noticias"}`,
      message: cuerpo,
      priority: urgente ? 4 : 3,
      click: pagina,
      ...(top.imagen ? { attach: `${pagina}/api/tarjeta?${p}`, filename: "testigo.jpg" } : {}),
      actions: [
        { action: "view", label: "Abrir TESTIGO", url: pagina },
        { action: "view", label: "Ver la nota", url: top.link },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  }).catch((e) => ({ ok: false, status: String(e) }));
  return ({ enviado: Boolean(r.ok), estado: r.status, noticias: nuevas.length });
}
