// Prepara lo que se publicaría de una noticia: el mismo texto que usa la publicación automática
// (redactado con palabras propias, responde la pregunta del titular) y el titular final de la imagen.
import { textoPublicacion } from "../../../lib/resumen";
import { fotoRevisada } from "../../../lib/revisarfoto";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function POST(req) {
  const { n } = await req.json().catch(() => ({}));
  if (!n?.id || !n?.link || !n?.titulo) return Response.json({ error: "falta la noticia" }, { status: 400 });
  const [pub, foto] = await Promise.all([textoPublicacion(n), fotoRevisada(n)]);
  return Response.json({ titulo: pub.titulo || n.titulo, texto: pub.texto, via: pub.via, foto });
}
