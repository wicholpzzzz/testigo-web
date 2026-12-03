// Vista previa de "cómo se vería" una noticia publicada, para la Oficina TESTIGO (artifact de claude.ai).
// Es pública pero solo dibuja noticias que TESTIGO ya tiene hoy (se buscan por su enlace o id): no acepta
// textos ni fotos inventados. Responde con una redirección a la tarjeta firmada en tamaño chico (540 px).
import { obtenerNoticias } from "../../../lib/noticias";
import { firmar } from "../../../lib/firma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const u = (q.get("u") || "").trim();
  const id = (q.get("id") || "").trim();
  if (!u && !id) return new Response("Falta la noticia", { status: 400 });
  const noticias = await obtenerNoticias();
  const n = noticias.find((x) => (id && x.id === id) || (u && (x.link === u || (x.alternas || []).some((a) => a === u || a?.link === u)))) || null;
  if (!n) return new Response("Esa noticia ya no está en la lista de hoy", { status: 404 });
  const p = new URLSearchParams({ t: n.titulo, f: n.fuente || "", s: n.seccion || "", i: n.imagen || "", l: n.link || "", e: n.etiqueta || "", id: n.id, w: "540" });
  p.set("firma", await firmar(p));
  return new Response(null, { status: 302, headers: { Location: `/api/tarjeta?${p}`, "Cache-Control": "public, s-maxage=600" } });
}
