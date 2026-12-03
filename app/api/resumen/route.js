import { resumenDeNota } from "../../../lib/resumen";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// /api/resumen?id=..&link=..&idioma=en&titulo=..  → { texto }  (vacío si la nota no se pudo leer)
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const texto = await resumenDeNota({ id: p.get("id") || "", link: p.get("link") || "", idioma: p.get("idioma") || "es", titulo: p.get("titulo") || "" });
  return Response.json({ texto });
}
