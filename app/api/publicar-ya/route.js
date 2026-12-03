// Publica de inmediato en la página de Facebook TESTIGO, sin abrir ninguna ventana: manda la imagen (URL firmada
// de la tarjeta) y el texto al webhook del escenario de Make "TESTIGO publicar ahora", que ya tiene permiso de
// publicar en la página. La URL del webhook va en la variable MAKE_WEBHOOK de Vercel (la pega el usuario).
// Esta ruta solo responde con la sesión de la página (middleware), así que solo tú puedes publicar.
import { firmar } from "../../../lib/firma";
import { fotoRevisada } from "../../../lib/revisarfoto";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET() {
  return Response.json({ configurado: Boolean((process.env.MAKE_WEBHOOK || "").trim()) });
}

export async function POST(req) {
  const webhook = (process.env.MAKE_WEBHOOK || "").replace(/\s+/g, "");
  if (!webhook) return Response.json({ ok: false, error: "Falta conectar Make (variable MAKE_WEBHOOK)." }, { status: 503 });
  const { n, titulo, etiqueta, diseno, texto } = await req.json().catch(() => ({}));
  if (!n?.id || !texto?.trim()) return Response.json({ ok: false, error: "Falta la noticia o el texto." }, { status: 400 });

  // Regla del usuario: foto reciente y del hecho exacto. El revisor elige entre las fotos de todos los medios.
  const rev = await fotoRevisada(n);
  if (rev?.ninguna) return Response.json({ ok: false, error: `No hay foto reciente del hecho (${rev.motivo}). Mejor elimínala.` }, { status: 422 });
  const p = new URLSearchParams({ t: titulo || n.titulo, s: n.seccion || "", i: rev?.imagen || n.imagen || "", l: rev?.imagen ? "" : n.link || "", e: etiqueta ?? n.etiqueta ?? "", id: n.id });
  // Diseño elegido con "🎨 Otro diseño" (0-14): se publica exactamente el que viste.
  if (rev?.imagen2) p.set("i2", rev.imagen2);
  // 0-14 con titular; 15 = limpio (solo foto, el de siempre)
  if (Number.isInteger(diseno) && diseno >= 0 && diseno < 16) p.set("d", String(diseno));
  p.set("firma", await firmar(p));
  const base = process.env.URL_PUBLICA || new URL(req.url).origin;
  const imagen = `${base}/api/tarjeta?${p}`;

  // Se genera la imagen antes de avisar a Make (así Facebook la recibe al instante) y se revisa que lleve
  // foto real de la nota (regla del usuario: toda publicación con imagen).
  const prueba = await fetch(imagen, { signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!prueba?.ok) return Response.json({ ok: false, error: "No se pudo generar la imagen; intenta de nuevo." }, { status: 502 });
  if (prueba.headers.get("x-foto") !== "1") return Response.json({ ok: false, error: "Esta noticia no tiene foto real disponible, así que no se publica." }, { status: 422 });
  const r = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imagen, texto: texto.trim(), titulo: titulo || n.titulo, id: n.id }),
    signal: AbortSignal.timeout(20000),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (!r.ok) return Response.json({ ok: false, error: `Make no respondió (${r.status}).` }, { status: 502 });
  return Response.json({ ok: true });
}
