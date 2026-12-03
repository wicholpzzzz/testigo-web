import { unstable_cache } from "next/cache";
import { sinGanchos, esGancho } from "./ganchos";
import { google } from "./traducir";
import { redactar } from "./redactar";

// Lee la nota original y arma un resumen con sus primeros párrafos (qué pasó, quién, dónde, cifras),
// para que el texto de Facebook traiga la noticia y nadie tenga que entrar al link.

const ENT = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", hellip: "…", ndash: "–", mdash: "—", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", uuml: "ü", iexcl: "¡", iquest: "¿" };
const decodificar = (s) =>
  String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
const plano = (html) => decodificar(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// Párrafos que no son la noticia: publicidad, créditos, "lee también", avisos de cookies, etc.
const RELLENO = /^(lee también|te puede interesar|también lee|leer más|ver más|publicidad|foto:|fotos?:|video:|imagen:|crédito|getty|ap photo|reuters|efe\b|afp\b|suscr[ií]b|newsletter|síguenos|copyright|©|todos los derechos|this story|sign up|subscribe|advertisement|related:|watch:|read more|cookies?|aviso de privacidad)/i;

function esProsa(p) {
  if (p.length < 70 || p.length > 1500) return false;
  if (RELLENO.test(p) || esGancho(p)) return false;
  if (!/[.!?…"”»]$/.test(p)) return false; // un párrafo de verdad termina en punto
  if ((p.match(/\s/g) || []).length < 10) return false;
  if (/https?:\/\/|@\w+\.\w+|\{|\}|function\(|var |window\./.test(p)) return false;
  return true;
}

// 1º el cuerpo que los medios publican para Google (JSON-LD articleBody), 2º los <p> de la página
function parrafosDe(html) {
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ld) {
    try {
      const datos = JSON.parse(m[1].trim());
      const pila = Array.isArray(datos) ? [...datos] : [datos];
      while (pila.length) {
        const x = pila.shift();
        if (!x || typeof x !== "object") continue;
        if (Array.isArray(x["@graph"])) pila.push(...x["@graph"]);
        if (typeof x.articleBody === "string" && x.articleBody.length > 200) {
          const ps = x.articleBody.split(/\n+|(?<=[.!?])\s{2,}/).map(plano).filter(esProsa);
          if (ps.length) return ps;
        }
      }
    } catch {}
  }
  const limpio = html
    .replace(/<(script|style|noscript|figure|figcaption|aside|nav|footer|header|form|iframe|svg)[\s\S]*?<\/\1>/gi, " ");
  return [...limpio.matchAll(/<p[\s>][\s\S]*?<\/p>/gi)].map((m) => plano(m[0])).filter(esProsa);
}

function armar(parrafos, titulo) {
  const t = String(titulo || "").toLowerCase().slice(0, 60);
  const vistos = new Set();
  const out = [];
  let largo = 0;
  for (const p of parrafos) {
    const limpio = sinGanchos(p);
    const clave = limpio.toLowerCase().slice(0, 60);
    if (!limpio || limpio.length < 60 || vistos.has(clave) || clave === t) continue;
    vistos.add(clave);
    out.push(limpio);
    largo += limpio.length;
    if (out.length >= 4 || largo >= 650) break;
  }
  return out.join("\n\n");
}

// Citas textuales de la nota (estilo Cerebros): frases entre comillas de 40 a 320 caracteres.
function citasDe(parrafos, titulo) {
  const t = String(titulo || "").toLowerCase();
  const out = [];
  for (const p of parrafos) {
    for (const m of p.matchAll(/[“"«]([^“”"«»]{40,320})[”"»]/g)) {
      const antes = p[m.index - 1] || " ";
      const c = m[1].trim().replace(/\s+/g, " ");
      // la comilla debe abrir (no cerrar otra cita) y la frase debe empezar como frase
      if (/[\p{L}\d]/u.test(antes) || !/^[¿¡\p{Lu}]/u.test(c) || /[,;:]$/.test(c)) continue;
      if (/https?:|www\.|@\w/.test(c) || t.includes(c.toLowerCase().slice(0, 40))) continue;
      if (out.some((x) => x.slice(0, 40) === c.slice(0, 40))) continue;
      out.push(c);
      if (out.length >= 2) return out;
    }
  }
  return out;
}

function permitido(link) {
  try {
    const u = new URL(link);
    if (!/^https?:$/.test(u.protocol)) return false;
    return !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[|0\.)/.test(u.hostname);
  } catch {
    return false;
  }
}

async function resumirSinCache(link, idioma, titulo) {
  if (!permitido(link)) throw new Error("link no permitido");
  const r = await fetch(link, {
    headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "Accept-Language": "es-MX,es;q=0.9,en;q=0.8" },
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`nota ${r.status}`);
  const html = (await r.text()).slice(0, 1_500_000);
  const parrafos = parrafosDe(html);
  let texto = armar(parrafos, titulo);
  if (!texto) throw new Error("sin párrafos"); // no se guarda: se usa el resumen del medio
  let citas = citasDe(parrafos, titulo);
  if (idioma && idioma !== "es") {
    const partes = await Promise.all(texto.split("\n\n").map((p) => google(p).catch(() => "")));
    if (partes.some((p) => !p)) throw new Error("sin traducir");
    texto = partes.map(sinGanchos).filter(Boolean).join("\n\n");
    if (!texto) throw new Error("vacío");
    citas = (await Promise.all(citas.map((c) => google(c).catch(() => "")))).filter(Boolean);
  }
  // Redacción propia con Claude (si hay ANTHROPIC_API_KEY): responde la pregunta del titular y no copia párrafos.
  const red = await redactar({ titulo, cuerpo: cuerpoDe(html, parrafos) });
  return { texto, citas, redactado: red?.texto || "", sinRespuesta: Boolean(red?.sinRespuesta) };
}

// Texto completo de la nota para el redactor: los párrafos reales de la nota (ya filtrados), más los <p>
// y listas del <article> más grande de la página (ahí suelen venir los datos que responden un
// titular-pregunta, p. ej. la lista de estados). Antes se tomaba el primer <article>, que a veces es
// un recuadro de "notas relacionadas" y dejaba al redactor sin la nota.
function cuerpoDe(html, parrafos = []) {
  const limpio = html.replace(/<(script|style|noscript|svg|iframe|form)[\s\S]*?<\/\1>/gi, " ");
  const articulos = limpio.match(/<article[\s\S]*?<\/article>/gi) || [];
  const art = articulos.sort((a, b) => b.length - a.length)[0] || limpio;
  const ps = [...art.matchAll(/<p[\s>][\s\S]*?<\/p>/gi)].map((m) => plano(m[0])).filter((t) => t.length > 25);
  const lis = [...art.matchAll(/<li[\s>][\s\S]*?<\/li>/gi)].map((m) => plano(m[0])).filter((t) => t.length > 2 && t.length < 220);
  const partes = [parrafos.join("\n")];
  const extra = ps.filter((p) => !parrafos.includes(p));
  if (extra.length) partes.push(extra.join("\n"));
  if (lis.length) partes.push("Listas en la página:\n- " + lis.slice(0, 80).join("\n- "));
  return partes.filter(Boolean).join("\n\n").slice(0, 14000);
}

const guardadoDe = (id, link, idioma, titulo) =>
  unstable_cache(() => resumirSinCache(link, idioma, titulo), ["resumen-v14", id || link], { revalidate: 2 * 86400 });

export async function resumenDeNota({ id, link, idioma, titulo }) {
  try {
    return (await guardadoDe(id, link, idioma, titulo)()).texto;
  } catch {
    return "";
  }
}

// Quita la pregunta de un titular ("Frente frío 5 entra a México: ¿Qué estados…?" → "Frente frío 5 entra a México").
export function sinPregunta(titulo) {
  if (!/[¿?]/.test(titulo)) return titulo;
  const antes = titulo.split(/[:|–—]\s*¿|¿/)[0].replace(/[\s:|–—,;-]+$/, "").trim();
  return antes.length >= 15 ? antes : "";
}

const recortar = (t, max) => (t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, "") + "…");

// Texto para publicar. Devuelve { texto, titulo }: si el titular pregunta algo, el texto lo responde;
// si no se pudo responder, el titulo regresa sin la pregunta (o vacío = mejor no publicar esa nota).
export async function textoPublicacion(n) {
  let r = { texto: "", citas: [] };
  try { r = await guardadoDe(n.id, n.link, n.original || n.idioma, n.titulo)(); } catch {}
  const pregunta = /[¿?]/.test(n.titulo);
  if (r.redactado) return { texto: r.redactado, titulo: n.titulo, via: "redactado" };
  // Si la página no se pudo leer (o no dio cuerpo), se redacta con el resumen del propio feed.
  if (!r.sinRespuesta && (n.resumen || "").length > 80) {
    const red = await redactar({ titulo: n.titulo, cuerpo: n.resumen });
    if (red?.texto) return { texto: red.texto, titulo: n.titulo, via: "redactado-rss" };
  }
  // Sin redacción: NO se copian párrafos del medio (derechos de autor) ni citas sueltas (pueden ser
  // de otro tema). Va el titular solo; si preguntaba algo, sin la pregunta.
  const titulo = pregunta ? sinPregunta(n.titulo) : n.titulo;
  const titular = (titulo || n.titulo).replace(/[.\s]+$/, "");
  return { texto: `${titular}.`, titulo, via: "titular" };
}

// Compatibilidad con código anterior.
export async function textoCerebros(n) {
  return (await textoPublicacion(n)).texto;
}
