// Revisor de fotos (regla del usuario, 19-nov): CADA noticia lleva una foto RECIENTE y del HECHO EXACTO.
// Artista → como se ve hoy (no escena de película vieja ni archivo). Junta/evento de Sheinbaum → foto de ESA junta.
// Se juntan las fotos de todos los medios que publicaron la misma noticia (lib/duplicados.js guarda `alternas`),
// se quitan las de fecha vieja (lib/fotovieja.js) y Gemini (plan gratis) las mira y elige la mejor.
// Resultado (se guarda 2 días por noticia):
//   { imagen, fuente, motivo }   → usar esa foto (la tarjeta se arma con ella, sin leer otra og:image)
//   { ninguna: true, motivo }    → ninguna sirve: no publicar
//   null                         → no se pudo revisar (sin clave de Gemini o error): se usa la foto de siempre
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { fotoDeNota } from "./og";
import { fotoVieja } from "./fotovieja";

const NAV = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" };
const MODELOS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-flash-lite-latest"];
const clave = () => (process.env.GEMINI_API_KEY || process.env.GEMINI || "").replace(/\s+/g, "");

const INSTRUCCIONES = `Eres el editor de fotografía de TESTIGO, una página de noticias para México. Eliges la foto que acompaña una noticia.
REGLA DEL DUEÑO (obligatoria): la foto debe ser RECIENTE y del HECHO EXACTO de la noticia.
- Si la noticia habla de un artista o famoso: foto ACTUAL de esa persona (evento, alfombra roja o retrato de estos meses, como se ve hoy). NO sirven escenas de películas o series, ni fotos de hace años, ni fotos de otra persona.
- Si habla de una junta, reunión, gira, conferencia o evento de la presidenta Claudia Sheinbaum u otro político: foto de ESA junta/evento (las personas y el lugar de la noticia). NO sirve una foto genérica o de otro evento.
- Deportes: del partido, pelea o jugador de la noticia, reciente. Accidentes, crímenes, clima: del lugar y del hecho.
- Nunca sirven: logos, carteles o gráficos con mucho texto, capturas de video con letreros, collages de caras, fotos de archivo genéricas, imágenes hechas con IA.
Usa el contexto: ropa, edad aparente, lugar, letreros, quiénes aparecen, si parece fotograma de cine/TV o foto de agencia del evento.
Responde SOLO JSON: {"fotos":[{"n":<número>,"sirve":true|false,"puntaje":<0-10>,"motivo":"<máx 15 palabras en español>"}]}`;

async function miniatura(url) {
  try {
    const r = await fetch(url, { headers: NAV, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    const meta = await sharp(buf, { failOn: "none" }).metadata();
    if (!(meta.width >= 400)) return null;
    const jpg = await sharp(buf, { failOn: "none" }).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer();
    return { b64: jpg.toString("base64"), ancho: meta.width, alto: meta.height, exif: meta.exif ? true : false };
  } catch {
    return null;
  }
}

async function candidatas(n) {
  const lista = [{ imagen: n.imagen, fuente: n.fuente }];
  const og = n.link ? await fotoDeNota(n.id, n.link) : "";
  if (og) lista.push({ imagen: og, fuente: n.fuente });
  for (const a of (n.alternas || []).slice(0, 6)) {
    lista.push({ imagen: a.imagen || (a.link ? await fotoDeNota(a.id || a.link, a.link) : ""), fuente: a.fuente });
  }
  const vistas = new Set();
  return lista.filter((c) => {
    if (!/^https?:\/\//.test(c.imagen || "") || fotoVieja(c.imagen)) return false;
    const k = c.imagen.split("?")[0];
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  }).slice(0, 6);
}

async function preguntarGemini(n, fotos) {
  const hoy = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
  const partes = [{ text: `Hoy es ${hoy}.\nTitular: ${n.titulo}\nResumen: ${(n.resumen || "").slice(0, 500)}\nFuente: ${n.fuente}\n\nFotos candidatas:` }];
  fotos.forEach((f, i) => {
    partes.push({ text: `Foto ${i + 1} (${f.fuente}, ${f.ancho}×${f.alto}, URL: ${f.imagen.slice(0, 160)})` });
    partes.push({ inline_data: { mime_type: "image/jpeg", data: f.b64 } });
  });
  const fallas = [];
  for (const modelo of MODELOS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": clave() },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCCIONES }] },
          contents: [{ role: "user", parts: partes }],
          generationConfig: { maxOutputTokens: 800, temperature: 0.1, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) { fallas.push(`${modelo} ${r.status}`); continue; }
      const j = await r.json();
      const txt = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
      const datos = JSON.parse(txt.replace(/^```(json)?|```$/g, "").trim());
      if (Array.isArray(datos.fotos)) return datos.fotos;
      fallas.push(`${modelo} sin fotos`);
    } catch (e) {
      fallas.push(`${modelo} ${e?.message || e}`);
    }
  }
  throw new Error(fallas.join(" ; "));
}

async function revisar(n) {
  const cands = await candidatas(n);
  if (!cands.length) return { ninguna: true, motivo: "ninguna foto disponible es reciente" };
  const fotos = (await Promise.all(cands.map(async (c) => ({ ...c, ...(await miniatura(c.imagen)) })))).filter((f) => f.b64);
  if (!fotos.length) return { ninguna: true, motivo: "no se pudo bajar ninguna foto" };
  const notas = await preguntarGemini(n, fotos);
  const buenas = notas.filter((x) => x.sirve && Number(x.puntaje) >= 6 && fotos[x.n - 1])
    .sort((a, b) => b.puntaje - a.puntaje || fotos[b.n - 1].ancho - fotos[a.n - 1].ancho);
  if (!buenas.length) return { ninguna: true, motivo: notas.map((x) => x.motivo).filter(Boolean).slice(0, 2).join(" / ") || "ninguna es del hecho" };
  const f = fotos[buenas[0].n - 1];
  // 2ª foto (otro medio, también reciente y del hecho) para el díptico estilo Cerebros
  const otra = buenas.slice(1).find((x) => x.puntaje >= 7 && fotos[x.n - 1].imagen.split("?")[0] !== f.imagen.split("?")[0]);
  return { imagen: f.imagen, fuente: f.fuente, motivo: buenas[0].motivo || "", imagen2: otra ? fotos[otra.n - 1].imagen : "" };
}

export async function fotoRevisada(n) {
  if (!n?.id || String(n.id).startsWith("cmp-")) return null; // las de Cerebros/City Reynosa ya las revisó la tarea
  if (!clave()) return null;
  try {
    // si Gemini falla se lanza error y unstable_cache NO lo guarda (se reintenta la próxima vez)
    return await unstable_cache(() => revisar(n), ["foto-v2", String(n.id)], { revalidate: 2 * 86400 })();
  } catch {
    return null;
  }
}
