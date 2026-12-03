// Lo que la gente en México está buscando AHORA (Google Trends, RSS público). Sirve para ir un paso adelante:
// una noticia que coincide con una búsqueda en tendencia sube en el ranking de publicación automática.
import { unstable_cache } from "next/cache";

const quitar = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ");
const VACIAS = new Set("para como esta este sobre entre desde hasta tras ante contra donde cuando porque pero segun hace dice del las los una uno que con por sin vs".split(" "));
export const clavesDe = (s) => quitar(s).split(/\s+/).filter((w) => w.length >= 3 && !VACIAS.has(w));

async function leer() {
  const r = await fetch("https://trends.google.com/trending/rss?geo=MX", {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36" },
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`trends ${r.status}`);
  const xml = await r.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const termino = (it.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
    const trafico = Number(((it.match(/<ht:approx_traffic>([^<]*)</) || [])[1] || "0").replace(/[^\d]/g, "")) || 0;
    const titulos = [...it.matchAll(/<ht:news_item_title>([^<]*)</g)].map((m) => m[1]);
    return { termino, trafico, titulos };
  }).filter((t) => t.termino);
}

export async function tendencias() {
  try {
    return await unstable_cache(leer, ["tendencias-mx-v1"], { revalidate: 1800 })();
  } catch {
    return [];
  }
}

// Bono por tendencia: el término completo aparece en el titular, o el titular se parece a una nota de la tendencia.
export function bonoTendencia(titulo, lista) {
  const t = " " + quitar(titulo).replace(/\s+/g, " ") + " ";
  const mias = new Set(clavesDe(titulo));
  let mejor = 0;
  for (const { termino, trafico, titulos } of lista) {
    const peso = 1 + Math.log10(Math.max(trafico, 100)) / 2; // 100+ → 2, 10 mil+ → 3, 1 millón+ → 4
    const term = " " + quitar(termino).replace(/\s+/g, " ").trim() + " ";
    let pega = term.trim().length >= 4 && t.includes(term);
    if (!pega) {
      for (const o of titulos) {
        const suyas = clavesDe(o);
        const comun = suyas.filter((w) => w.length >= 4 && mias.has(w)).length;
        if (comun >= 3) { pega = true; break; }
      }
    }
    if (pega) mejor = Math.max(mejor, peso);
  }
  return mejor;
}
