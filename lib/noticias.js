import { completarFotos } from "./og";
import { agrupar } from "./duplicados";
import { XMLParser } from "fast-xml-parser";
import { FUENTES, clasificar, espectaculoValido } from "./fuentes";
import { traducirTodas } from "./traducir";
import { sinGanchos, titularLimpio } from "./ganchos";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text" });
// Solo noticias del día: desde las 00:00 de hoy en la Ciudad de México (UTC-6, sin horario de verano).
// A medianoche la lista empieza de cero y las del día anterior desaparecen.
export function inicioDelDia(ahora = Date.now()) {
  const mx = new Date(ahora - 6 * 3600 * 1000); // reloj de CDMX expresado en UTC
  return Date.UTC(mx.getUTCFullYear(), mx.getUTCMonth(), mx.getUTCDate()) + 6 * 3600 * 1000;
}

const texto = (v) => (v == null ? "" : typeof v === "string" ? v : v["#text"] ?? (Array.isArray(v) ? texto(v[0]) : ""));
const limpiar = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#8217;/g, "’")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function imagenDe(it) {
  const cand = [it["media:content"], it["media:thumbnail"], it.enclosure, it["media:group"]?.["media:content"]];
  for (const c of cand) {
    const arr = Array.isArray(c) ? c : c ? [c] : [];
    for (const x of arr) {
      const url = x?.["@url"];
      if (url && !/\.(mp4|mp3|m3u8)(\?|$)/i.test(url)) return url;
    }
  }
  const html = texto(it["content:encoded"]) + texto(it.description);
  const m = html.match(/<img[^>]+src="([^"]+)"/i);
  return m ? m[1] : "";
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

async function leerFuente(fuente, fresco) {
  try {
    const r = await fetch(fuente.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; TestigoNoticias/1.0)" },
      ...(fresco ? { cache: "no-store" } : { next: { revalidate: 180 } }),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return [];
    const xml = parser.parse(await r.text());
    const items = xml?.rss?.channel?.item || xml?.feed?.entry || [];
    // Las fuentes locales publican poco: se aceptan sus notas de los últimos `dias` días.
    const limite = fuente.dias ? Date.now() - fuente.dias * 86400e3 : inicioDelDia();
    return (Array.isArray(items) ? items : [items])
      .map((it) => {
        const titulo = limpiar(texto(it.title));
        const link = texto(it.link) || it.link?.["@href"] || it.guid?.["#text"] || "";
        const fecha = new Date(texto(it.pubDate) || texto(it.published) || texto(it["dc:date"]) || texto(it.updated));
        const resumen = limpiar(texto(it.description) || texto(it.summary)).slice(0, 600);
        const item = { titulo, link, resumen, fecha: fecha.getTime() || 0, fuente: fuente.nombre, idioma: fuente.idioma || "es", original: fuente.idioma || "es", imagen: imagenDe(it) };
        item.seccion = clasificar(item, fuente);
        item.id = hash(link || titulo);
        return item;
      })
      .filter((x) => x.titulo && x.link && x.fecha >= limite && x.fecha <= Date.now() + 3600 * 1000);
  } catch {
    return [];
  }
}

// Etiqueta de la imagen según la noticia (en vez de la hora). Vacía = sin etiqueta.
// Etiquetas SOLO para noticias urgentes y de suma importancia (pedido del usuario 12-nov: se usaban demasiado).
// "medios" = cuántos medios distintos están cubriendo la misma noticia: es la prueba de que es importante.
const URGENTE = /\b(sismo|terremoto|explosi[oó]n|tiroteo|balacera|ataque armado|atentado|bombarde\w*|hurac[aá]n|tsunami|evacua\w*|derrumbe|colaps\w*|incendio forestal|masacre|muertos)/i;
const ULTIMA = /\b([uú]ltima hora|acaba de|urgente)\b/i;
const SIN_CONFIRMAR = /\b(sin confirmar|no confirmad[oa]|versiones? preliminar\w*|reportes? preliminar\w*|aun no se confirma)/i;

export function etiquetar(n, ahora = Date.now(), medios = 1) {
  const minutos = (ahora - n.fecha) / 60000;
  const dura = ["mexico", "eeuu", "mundo", "reynosa"].includes(n.seccion);
  // URGENTE: tragedia o emergencia real, reciente y cubierta por varios medios.
  if (dura && URGENTE.test(n.titulo) && minutos < 4 * 60 && medios >= 3) return "URGENTE";
  // DE ÚLTIMA HORA: una noticia grande que está estallando ahora (muchos medios en la última hora y media).
  if (minutos < 90 && (medios >= 4 || (ULTIMA.test(n.titulo) && medios >= 3))) return "DE ÚLTIMA HORA";
  // DE REVISARSE: solo algo importante que todavía no está confirmado.
  if (SIN_CONFIRMAR.test(n.titulo) && medios >= 3 && minutos < 6 * 60) return "DE REVISARSE";
  return "";
}

export async function obtenerNoticias({ fresco = false } = {}) {
  const listas = await Promise.all(FUENTES.map((f) => leerFuente(f, fresco)));
  const vistos = new Set();
  const porFuente = {};
  const todas = listas
    .flat()
    .sort((a, b) => b.fecha - a.fecha)
    .filter((x) => {
      const clave = x.titulo.toLowerCase().replace(/[^a-záéíóúñ0-9 ]/gi, "").slice(0, 70);
      if (vistos.has(clave)) return false;
      // máximo por medio (30, o el "max" de la fuente) para que ninguno acapare la página
      porFuente[x.fuente] = (porFuente[x.fuente] || 0) + 1;
      const tope = FUENTES.find((f) => f.nombre === x.fuente)?.max || 30;
      if (porFuente[x.fuente] > tope) return false;
      vistos.add(clave);
      return true;
    });
  const finales = todas.slice(0, 360);
  await Promise.all([traducirTodas(finales.filter((x) => x.idioma !== "es")), completarFotos(finales)]);
  finales.forEach((x) => {
    x.titulo = titularLimpio(x.titulo); // sin "aquí te decimos…" ni ganchos
    x.resumen = sinGanchos(x.resumen);
    // Sección: se decide DESPUÉS de traducir (así las notas en inglés también se leen en español).
    x.seccion = clasificar(x, FUENTES.find((f) => f.nombre === x.fuente) || { seccion: x.seccion });
  });
  // Regla del usuario: TODAS en español y TODAS con imagen. Lo que no se pudo traducir o no tiene foto no se muestra.
  // Fuera anuncios disfrazados de nota (promociones de apuestas, códigos de descuento).
  const ANUNCIO = /(promociones? de apuestas|c[oó]digos? promocional|bonos? de (bienvenida|apuestas)|apuestas deportivas|sportsbook|casas? de apuestas)/i;
  // Hollywood: solo noticias de artistas (premios, estrenos, muertes, cancelaciones…), sin chisme (regla del usuario).
  const validas = finales.filter((x) => x.idioma === "es" && x.imagen && x.seccion !== "opinion" && !ANUNCIO.test(x.titulo) && (x.seccion !== "hollywood" || espectaculoValido(x)));
  // Una sola nota por noticia aunque la publiquen varios medios (lib/duplicados.js); x.medios = cuántos la cubrían.
  const unicas = agrupar(validas).sort((a, b) => b.fecha - a.fecha);
  // Solo las grandes (muchos medios) llevan etiqueta.
  for (const x of unicas) x.etiqueta = etiquetar(x, Date.now(), x.medios);
  return unicas;
}
