import { obtenerNoticias } from "../../../lib/noticias";
import COMPETENCIA from "../../../lib/competencia.json";
import { notasDeLaJunta } from "../../../lib/junta";

export const dynamic = "force-dynamic";
export const maxDuration = 120; // la primera traducción del día puede tardar unos segundos

export async function GET(req) {
  const fresco = new URL(req.url).searchParams.get("fresco") === "1";
  const noticias = await obtenerNoticias({ fresco });
  return Response.json(
    { actualizado: Date.now(), noticias, ...notasDeLaJunta(noticias), competencia: (COMPETENCIA.notas || []).filter((n) => Date.now() - n.fecha < 36 * 3600e3) },
    { headers: { "Cache-Control": fresco ? "no-store" : "s-maxage=120, stale-while-revalidate=600" } }
  );
}
