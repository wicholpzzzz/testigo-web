// Foto de portada de una nota (og:image / twitter:image) para los medios que no la traen en su RSS
// (DW, Al Jazeera, The Hollywood Reporter…). Se guarda 2 días por nota para no leer la página cada vez.
import { unstable_cache } from "next/cache";

const NAV = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36", "Accept-Language": "es-MX,es;q=0.9,en;q=0.8" };

async function leerOg(link) {
  const r = await fetch(link, { headers: NAV, signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!r.ok) return "";
  const html = (await r.text()).slice(0, 1_500_000);
  const m =
    html.match(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["']/i);
  const url = (m?.[1] || "").replace(/&amp;|&#0*38;|&#x26;/gi, "&").trim();
  if (!/^https?:\/\//.test(url)) return "";
  // logos e imágenes genéricas del medio no cuentan como foto de la noticia
  const archivo = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
  if (/logo|placeholder|fallback|generic|default[-_]?(share|og|image|promo)|share[-_]?img/i.test(archivo)) return "";
  return url;
}

export async function fotoDeNota(id, link) {
  try {
    return await unstable_cache(() => leerOg(link), ["og-v1", id], { revalidate: 2 * 86400 })();
  } catch {
    return "";
  }
}

// Completa la foto de las notas que no la traen, con máximo `paralelo` lecturas a la vez.
export async function completarFotos(notas, paralelo = 8) {
  const faltan = notas.filter((n) => !n.imagen && n.link);
  let i = 0;
  await Promise.all(
    Array.from({ length: paralelo }, async () => {
      while (i < faltan.length) {
        const n = faltan[i++];
        n.imagen = await fotoDeNota(n.id, n.link);
      }
    })
  );
}
