import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SECCIONES } from "../../../lib/fuentes";
import { encuadre } from "../../../lib/encuadre";
import { disenoTendencia } from "../../../lib/disenos";

export const runtime = "nodejs";
export const maxDuration = 60;

const W = 1080, H = 1350;
// Se diseña a 1080×1350 pero se entrega a 2048 de ancho: es el máximo que Facebook muestra, así casi no la
// recomprime ni la agranda (a 1080 Facebook la estiraba y perdía nitidez).
const SALIDA = 2048;
const ESC = SALIDA / W;
const PUB = path.join(process.cwd(), "public");
let RECURSOS = null;
const EMOJI = { sirena: "1f6a8", rayo: "26a1", ojos: "1f440", fuego: "1f525", megafono: "1f4e2", mundo: "1f30e", balon: "26bd", cine: "1f3ac", control: "1f3ae", mx: "1f1f2-1f1fd", us: "1f1fa-1f1f8", ciencia: "1f52c", boom: "1f4a5", alerta: "2757", chincheta: "1f4cc" };

async function recursos() {
  if (!RECURSOS) {
    const [anton, archivo, bebas, marker, bangers, rubik, logo] = await Promise.all([
      readFile(path.join(PUB, "fuentes/Anton-Regular.ttf")),
      readFile(path.join(PUB, "fuentes/ArchivoBlack-Regular.ttf")),
      readFile(path.join(PUB, "fuentes/BebasNeue-Regular.ttf")),
      readFile(path.join(PUB, "fuentes/PermanentMarker-Regular.ttf")),
      readFile(path.join(PUB, "fuentes/Bangers-Regular.ttf")),
      readFile(path.join(PUB, "fuentes/RubikMonoOne-Regular.ttf")),
      readFile(path.join(PUB, "marca_agua.png")),
    ]);
    // Emojis Twemoji (CC-BY 4.0, github.com/jdecked/twemoji) usados como stickers.
    const emojis = {};
    for (const [k, f] of Object.entries(EMOJI)) {
      emojis[k] = `data:image/svg+xml;base64,${(await readFile(path.join(PUB, "stickers", f + ".svg"))).toString("base64")}`;
    }
    RECURSOS = { anton, archivo, bebas, marker, bangers, rubik, emojis, logo: `data:image/png;base64,${logo.toString("base64")}` };
  }
  return RECURSOS;
}

const NAV = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36", Accept: "text/html,image/webp,image/jpeg,image/png,image/*;q=0.8,*/*;q=0.5", "Accept-Language": "es-MX,es;q=0.9,en;q=0.8" };

function numero(s) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0;
  return h;
}

async function ogImage(link, diag = []) {
  try {
    const r = await fetch(link, { headers: NAV, signal: AbortSignal.timeout(8000) });
    diag.push(`nota ${r.status}`);
    const html = (await r.text()).slice(0, 1500000);
    const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image(?::url|:secure_url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image(?::url|:secure_url)?|twitter:image(?::src)?)["']/i);
    return m ? new URL(m[1].replace(/&amp;|&#0*38;|&#x26;/gi, "&"), link).toString() : "";
  } catch {
    return "";
  }
}

// Pide la versión grande cuando el medio da una miniatura (BBC, resizers con ancho en la URL)
function versionGrande(url) {
  return String(url || "")
    .replace(/(ichef\.bbci\.co\.uk\/(?:ace\/(?:standard|ws)|news))\/\d+\//, "$1/1024/")
    .replace(/([?&](?:w|width)=)(\d{2,4})(?=&|$)/i, (m, a, n) => (Number(n) < 2048 ? `${a}2048` : m))
    .replace(/([?&](?:h|height)=)(\d{2,4})(?=&|$)/i, (m, a, n) => (Number(n) < 2560 ? `${a}2560` : m));
}

// Logos e imágenes genéricas del medio (colores planos, poca textura): no son la foto de la noticia
async function pareceLogo(url, buf) {
  // solo el nombre del archivo (las carpetas de los CDN dicen "default" o "branded" aunque sea una foto real)
  const archivo = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() || "");
  if (/logo|placeholder|fallback|generic|default[-_]?(share|og|image|promo)|share[-_]?img/i.test(archivo)) return true;
  const s = await sharp(buf, { failOn: "none" }).resize(96, 96, { fit: "fill" }).stats();
  const dominante = await sharp(buf, { failOn: "none" }).resize(24, 24, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const cuenta = {};
  for (let i = 0; i + 2 < dominante.length; i += 3) {
    const k = `${dominante[i] >> 5}${dominante[i + 1] >> 5}${dominante[i + 2] >> 5}`;
    cuenta[k] = (cuenta[k] || 0) + 1;
  }
  const max = Math.max(...Object.values(cuenta)) / (dominante.length / 3);
  return s.entropy < 2.5 || (max > 0.6 && s.entropy < 4); // gráficas y mapas sí pasan; logos planos no
}

async function bajar(url, diag = []) {
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: NAV, signal: AbortSignal.timeout(9000) });
    diag.push(`${r.status} ${url.slice(0, 90)}`);
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    const meta = await sharp(buf, { failOn: "none" }).metadata();
    if (!(meta.width >= 300) || (await pareceLogo(url, buf))) { diag.push(`descartada ${meta.format} ${meta.width}`); return null; }
    return { buf, meta };
  } catch (e) {
    diag.push(`error ${e.message}`);
    return null;
  }
}

// Nitidez real de la foto (los CDN de los medios AGRANDAN la foto al tamaño pedido, así que el ancho engaña):
// detalle fino (laplaciano) a tamaño completo ÷ detalle a la mitad del tamaño. Una foto de verdad grande conserva
// detalle al tamaño completo (≈0.5–0.9); una agrandada casi no tiene (≈0.2–0.35). Sale en % (0–100).
async function nitidez(buf, ancho) {
  try {
    // ojo: sharp.stats() mide la imagen de ENTRADA, por eso primero se procesa a un buffer y luego se mide.
    const lap = async (w) => {
      const raw = await sharp(buf, { failOn: "none" }).resize({ width: w }).greyscale()
        .convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0], offset: 128 }).png().toBuffer();
      return (await sharp(raw).stats()).channels[0].stdev;
    };
    const w = Math.min(ancho || 1600, 1600);
    const [a, b] = await Promise.all([lap(w), lap(Math.round(w / 2))]);
    return b > 0 ? Math.round((a / b) * 100) : 0;
  } catch { return 0; }
}

// La foto más grande disponible: la del RSS (en versión grande) o la de portada de la nota (og:image)
async function mejorFoto(rss, link, diag = []) {
  const [a, b, c] = await Promise.all([
    bajar(versionGrande(rss), diag),
    versionGrande(rss) !== rss ? bajar(rss, diag) : null,
    link ? ogImage(link, diag).then((u) => (diag.push(`og ${u.slice(0, 90)}`), bajar(versionGrande(u), diag))) : null,
  ]);
  return [a, b, c].filter(Boolean).sort((x, y) => y.meta.width * y.meta.height - x.meta.width * x.meta.height)[0] || null;
}


// ===== Diseño LIMPIO (pedido del usuario 19-nov: "como Cerebros, sin tanto texto, pierde esencia y calidad") =====
// Solo la foto, sin titular, sin etiqueta y sin sección: todo el texto va en la publicación. Si hay una 2ª foto buena del
// mismo hecho (otro medio, elegida por lib/revisarfoto.js), díptico arriba/abajo como hace Cerebros. Único agregado:
// el sello TESTIGO chico en una esquina. Se arma con sharp (la foto no pasa por SVG, así no pierde calidad).
const LIMPIO = 15;
async function sinOrillas(f) {
  // quita un poco de orilla (ahí suelen ir el logo o el crédito del medio)
  const ancho = f.meta.autoOrient?.width || f.meta.width, alto = f.meta.autoOrient?.height || f.meta.height;
  const left = Math.round(ancho * 0.03), top = Math.round(alto * 0.03);
  const width = Math.round(ancho * 0.94), height = Math.round(alto * 0.9);
  const buf = await sharp(f.buf, { failOn: "none" }).rotate().extract({ left, top, width, height }).toBuffer();
  return { buf, w: width, h: height };
}
async function huella(buf) {
  return sharp(buf, { failOn: "none" }).resize(16, 16, { fit: "fill" }).greyscale().raw().toBuffer();
}
async function parecidas(a, b) {
  const [x, y] = await Promise.all([huella(a), huella(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d += Math.abs(x[i] - y[i]);
  return d / x.length < 18; // la misma foto publicada por dos medios
}
async function selloPng(rec, tam) {
  const w = Math.round(tam * 4.75), h = Math.round(tam * 1.32);
  const svg = await satori(
    <div style={{ width: w, height: h, display: "flex", alignItems: "center", justifyContent: "center", gap: Math.round(tam * 0.28), background: "#cd1923", color: "#fff", fontFamily: "Anton", fontSize: tam, lineHeight: 1 }}>
      <div style={{ display: "flex", width: Math.round(tam * 0.39), height: Math.round(tam * 0.39), borderRadius: 999, background: "#fff" }} />
      TESTIGO
    </div>,
    { width: w, height: h, fonts: [{ name: "Anton", data: rec.anton, style: "normal", weight: 400 }] }
  );
  return new Resvg(svg, { fitTo: { mode: "width", value: w } }).render().asPng();
}
async function tarjetaLimpia(original, segunda, salida, rec, diag) {
  // Como Cerebros: la foto conserva su forma (nada de franjas difuminadas). Una foto → su propia proporción
  // (entre 4:5 vertical y 1.91:1 horizontal, que es lo que Facebook muestra completo). Dos fotos → cuadro:
  // una arriba y otra abajo si las dos son horizontales; lado a lado si alguna es vertical.
  const ow = salida;
  const a = await sinOrillas(original);
  const b = segunda ? await sinOrillas(segunda) : null;
  const cubrir = (x, w, h) => sharp(x.buf, { failOn: "none" }).resize(w, h, { fit: "cover", position: "centre", kernel: "lanczos3" }).png().toBuffer();
  let base, oh;
  if (b && !(await parecidas(a.buf, b.buf))) {
    oh = ow;
    const linea = Math.max(4, Math.round(ow / 300));
    const apiladas = a.w / a.h >= 1.1 && b.w / b.h >= 1.1;
    diag.push(`limpio:diptico-${apiladas ? "arriba-abajo" : "lado-a-lado"}`);
    const m = Math.round((ow - linea) / 2);
    const [x, y] = apiladas
      ? await Promise.all([cubrir(a, ow, m), cubrir(b, ow, ow - m - linea)])
      : await Promise.all([cubrir(a, m, oh), cubrir(b, ow - m - linea, oh)]);
    base = await sharp({ create: { width: ow, height: oh, channels: 3, background: "#ffffff" } })
      .composite(apiladas ? [{ input: x, top: 0, left: 0 }, { input: y, top: m + linea, left: 0 }] : [{ input: x, top: 0, left: 0 }, { input: y, top: 0, left: m + linea }])
      .png().toBuffer();
  } else {
    const razon = Math.min(1.91, Math.max(0.8, a.w / a.h));
    oh = Math.round(ow / razon);
    diag.push(`limpio:una ${ow}x${oh}`);
    base = await cubrir(a, ow, oh);
  }
  const tam = Math.round(26 * (ow / W));
  const sello = await selloPng(rec, tam);
  const margen = Math.round(30 * (ow / W));
  return sharp(base, { failOn: "none" })
    .sharpen({ sigma: 0.6 })
    .composite([{ input: sello, top: margen, left: margen }])
    .jpeg({ quality: 93, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toBuffer();
}
// Edición propia de la foto: recorte de orillas (donde van los logos de los medios), reencuadre al tamaño exacto
// del recuadro enfocando lo importante (caras), y color distinto por noticia. Calidad alta.
async function fotoEditada(f, semilla, w, h, diag = []) {
  if (!f) return null;
  try {
    const { buf, meta } = f;
    const cx = 0.04 + (semilla % 4) / 100, cy = 0.04 + (semilla % 3) / 100;
    const ancho = meta.autoOrient?.width || meta.width, alto = meta.autoOrient?.height || meta.height;
    const left = Math.round(ancho * cx), top = Math.round(alto * cy);
    const width = Math.round(ancho * (1 - cx * 2)), height = Math.round(alto * (1 - cy - 0.08));
    const base = await sharp(buf, { failOn: "none" }).rotate().extract({ left, top, width, height }).toBuffer();
    // Encuadre que no corta rostros (lib/encuadre.js): recorte hacia las caras, o foto completa sobre fondo difuminado.
    const montada = await encuadre(base, width, height, w, h, diag);
    const out = await sharp(montada, { failOn: "none" })
      .modulate({ saturation: 0.9 + (semilla % 4) * 0.04, brightness: 1 })
      .linear(1.06, -6)
      .sharpen({ sigma: meta.width < w * 0.8 ? 1.2 : 0.7 })
      .jpeg({ quality: 94, chromaSubsampling: "4:4:4", mozjpeg: true })
      .toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

const PALETAS = [
  { fondo: "#0e0e12", texto: "#ffffff", acento: "#ffd400" },
  { fondo: "#f5f1e8", texto: "#141414", acento: "#be1923" },
  { fondo: "#0a2040", texto: "#ffffff", acento: "#00c8ff" },
  { fondo: "#260c30", texto: "#ffffff", acento: "#ff46a0" },
  { fondo: "#14281e", texto: "#f0f0e6", acento: "#aae63c" },
  { fondo: "#781220", texto: "#ffffff", acento: "#ffd678" },
];

function hace(ms) {
  const m = Math.max(1, Math.round((Date.now() - ms) / 60000));
  return m < 60 ? `HACE ${m} MIN` : `HACE ${Math.round(m / 60)} H`;
}

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const titulo = (q.get("t") || "").slice(0, 160);
  const fuente = q.get("f") || "";
  const sec = SECCIONES.find((s) => s.id === q.get("s")) || SECCIONES[0];
  const id = q.get("id") || titulo;
  const semilla = numero(id);
  const rec = await recursos();
  // la foto siempre ocupa todo el recuadro (el usuario lo pidió: sin espacios en blanco)
  const diag = [];
  // Tamaño de salida: 2048 (Facebook) por defecto; la lista pide miniaturas con &w=540 para cargar rápido.
  const salida = Math.min(SALIDA, Math.max(360, Number(q.get("w")) || SALIDA));
  const esc = salida / W;
  const original = await mejorFoto(q.get("i"), q.get("l"), diag);
  // Diseño por omisión = LIMPIO (solo foto). Los otros 15 (con titular) siguen disponibles con &d=0..14.
  const pedido = q.get("d") != null ? Number(q.get("d")) % 16 : LIMPIO;
  if (pedido === LIMPIO && original) {
    const segunda = q.get("i2") ? await mejorFoto(q.get("i2"), "", diag) : null;
    const [jpg, nit] = await Promise.all([tarjetaLimpia(original, segunda, salida, await recursos(), diag), nitidez(original.buf, original.meta.width)]);
    if (q.get("diag") === "1") return Response.json({ foto: true, diseno: "limpio", ancho: original.meta.width, alto: original.meta.height, nitidez: nit, diag });
    const h = { "Content-Type": "image/jpeg", "Cache-Control": "public, s-maxage=86400, immutable", "X-Foto": "1",
      "X-Foto-Ancho": String(original.meta.width || 0), "X-Foto-Alto": String(original.meta.height || 0), "X-Foto-Nitidez": String(nit) };
    if (q.get("dl") === "1") h["Content-Disposition"] = `attachment; filename="testigo-${id}.jpg"`;
    return new Response(jpg, { headers: h });
  }
  const foto = await fotoEditada(original, semilla, Math.round(W * esc), Math.round(H * esc), diag);
  const nitida = original ? await nitidez(original.buf, original.meta.width) : 0;
  if (q.get("diag") === "1") return Response.json({ foto: Boolean(foto), ancho: original?.meta?.width, alto: original?.meta?.height, nitidez: nitida, diag });
  const pal = PALETAS[semilla % PALETAS.length];
  const NDISENOS = 15;
  const diseno = q.get("d") != null ? Number(q.get("d")) % NDISENOS : semilla % NDISENOS;
  const fuenteTitular = ["Anton", "Archivo", "Anton", "Bebas", "Archivo"][diseno] || "Anton";
  const largo = titulo.length;
  const tam = fuenteTitular === "Archivo" ? (largo > 110 ? 50 : largo > 70 ? 60 : 72) : largo > 110 ? 70 : largo > 70 ? 84 : 100;
  // sin el nombre del medio en la imagen (el usuario lo pidió): solo la hora
  // etiqueta según la noticia (URGENTE, DE ÚLTIMA HORA, DE REVISARSE) o ninguna; ya no se muestra la hora
  const letrero = (q.get("e") || "").toUpperCase().slice(0, 30);
  const colorLetrero = letrero === "URGENTE" ? "#ff3b30" : letrero === "DE REVISARSE" ? "#ffb020" : pal.acento;

  const fotoBox = (estilo) =>
    foto ? (
      <img src={foto} width={W} height={H} style={{ position: "absolute", objectFit: "cover", ...estilo }} />
    ) : (
      <div style={{ position: "absolute", display: "flex", background: `linear-gradient(160deg, ${sec.color}, #000)`, ...estilo }} />
    );

  const titularDiv = (color, extra = {}) => (
    <div style={{ display: "flex", fontFamily: fuenteTitular, fontSize: tam, lineHeight: 1.05, color, textTransform: fuenteTitular === "Archivo" ? "none" : "uppercase", ...extra }}>
      {titulo}
    </div>
  );
  const chip = (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ display: "flex", background: sec.color, color: "#fff", fontFamily: "Bebas", fontSize: 38, padding: "4px 18px" }}>{sec.nombre.toUpperCase()}</div>
      {letrero ? <div style={{ display: "flex", fontFamily: "Bebas", fontSize: 34, color: colorLetrero }}>{letrero}</div> : null}
    </div>
  );
  // sin créditos impresos en la foto (el usuario lo pidió); la fuente va en el texto para Facebook
  const pie = () => <div style={{ display: "flex" }} />;
  // Marca de agua ÚNICA (pedido del usuario 12-nov): el sello rojo con punto blanco y la palabra TESTIGO,
  // en lugar del logo del ojo. `pos` = posición absoluta; `tam` = tamaño de letra.
  const sello = (pos = { top: 40, right: 50 }, tam = 44) => (
    <div style={{ position: "absolute", ...pos, width: Math.round(tam * 4.75), height: Math.round(tam * 1.32), justifyContent: "center", display: "flex", alignItems: "center", gap: Math.round(tam * 0.28), background: "#cd1923", color: "#fff", fontFamily: "Anton", fontSize: tam, lineHeight: 1, padding: `${Math.round(tam * 0.14)}px ${Math.round(tam * 0.46)}px`, boxShadow: "0 6px 18px rgba(0,0,0,0.35)" }}>
      <div style={{ display: "flex", width: Math.round(tam * 0.39), height: Math.round(tam * 0.39), borderRadius: 999, background: "#fff" }} />
      TESTIGO
    </div>
  );
  const logo = sello();

  let cuerpo;
  if (diseno === 0) {
    // foto completa con degradado y titular grande
    cuerpo = (
      <div style={{ display: "flex", width: W, height: H, background: "#000" }}>
        {fotoBox({ top: 0, left: 0, width: W, height: H })}
        <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: W, height: H, background: "linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,0.92) 70%)" }} />
        <div style={{ position: "absolute", left: 70, right: 70, bottom: 70, display: "flex", flexDirection: "column", gap: 26 }}>
          {chip}
          {titularDiv("#fff")}
          {pie("#ddd")}
        </div>
        {logo}
      </div>
    );
  } else if (diseno === 1) {
    // foto completa con panel de color translúcido encima, abajo
    cuerpo = (
      <div style={{ display: "flex", width: W, height: H, background: "#000" }}>
        {fotoBox({ top: 0, left: 0, width: W, height: H })}
        <div style={{ position: "absolute", left: 50, right: 50, bottom: 50, display: "flex", flexDirection: "column", gap: 24, padding: "40px 46px", background: `${pal.fondo}e6`, borderTop: `10px solid ${pal.acento}` }}>
          {chip}
          {titularDiv(pal.texto)}
        </div>
        {logo}
      </div>
    );
  } else if (diseno === 2) {
    // sello TESTIGO: banda roja y titular en barra blanca
    cuerpo = (
      <div style={{ display: "flex", width: W, height: H, background: "#000" }}>
        {fotoBox({ top: 0, left: 0, width: W, height: H })}
        <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: W, height: H, background: "linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.8) 100%)" }} />
        <div style={{ position: "absolute", top: 50, left: 50, display: "flex", background: "#cd1923", color: "#fff", fontFamily: "Anton", fontSize: 56, padding: "6px 26px", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", width: 22, height: 22, borderRadius: 11, background: "#fff" }} />
          TESTIGO
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 800, display: "flex", flexDirection: "column" }}>
          {letrero ? <div style={{ display: "flex", alignSelf: "flex-start", background: "#cd1923", color: "#fff", fontFamily: "Bebas", fontSize: 40, padding: "6px 70px" }}>{letrero}</div> : null}
          <div style={{ display: "flex", background: "#fafafa", padding: "26px 70px", borderLeft: `20px solid ${sec.color}` }}>
            {titularDiv("#111", { fontFamily: "Archivo", fontSize: Math.min(tam, 64), textTransform: "none" })}
          </div>
        </div>
        <div style={{ position: "absolute", left: 70, bottom: 50, display: "flex" }}>{pie("#ddd")}</div>
        {null}
      </div>
    );
  } else if (diseno === 3) {
    // foto completa, titular en recuadro de color resaltado
    cuerpo = (
      <div style={{ display: "flex", width: W, height: H, background: "#000" }}>
        {fotoBox({ top: 0, left: 0, width: W, height: H })}
        <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: W, height: H, background: "linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
        <div style={{ position: "absolute", left: 60, right: 60, bottom: 70, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0 }}>
          <div style={{ display: "flex", background: sec.color, color: "#fff", fontFamily: "Bebas", fontSize: 40, padding: "6px 22px" }}>
            {letrero || sec.nombre.toUpperCase()}
          </div>
          <div style={{ display: "flex", background: pal.acento, padding: "22px 30px" }}>
            {titularDiv("#111", { fontFamily: "Archivo", fontSize: Math.min(tam, 62), textTransform: "none" })}
          </div>
        </div>
        {logo}
      </div>
    );
  } else if (diseno === 4) {
    // foto completa, oscurecida hacia la izquierda, columna de texto encima
    cuerpo = (
      <div style={{ display: "flex", width: W, height: H, background: "#000" }}>
        {fotoBox({ top: 0, left: 0, width: W, height: H })}
        <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: W, height: H, background: "linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 80%)" }} />
        <div style={{ position: "absolute", left: 60, width: 640, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingBottom: 90, gap: 26 }}>
          <div style={{ display: "flex", background: sec.color, color: "#fff", fontFamily: "Bebas", fontSize: 38, padding: "4px 18px", alignSelf: "flex-start" }}>{sec.nombre.toUpperCase()}</div>
          {letrero ? <div style={{ display: "flex", fontFamily: "Bebas", fontSize: 32, color: colorLetrero }}>{letrero}</div> : null}
          {titularDiv("#fff", { fontSize: Math.round(tam * 0.8) })}
        </div>
        {logo}
      </div>
    );
  } else {
    cuerpo = disenoTendencia(diseno, { W, H, titulo, largo, sec, pal, letrero, colorLetrero, semilla, rec, fotoBox, logo, sello });
  }

  const svg = await satori(cuerpo, {
    width: W,
    height: H,
    fonts: [
      { name: "Anton", data: rec.anton, style: "normal", weight: 400 },
      { name: "Archivo", data: rec.archivo, style: "normal", weight: 400 },
      { name: "Bebas", data: rec.bebas, style: "normal", weight: 400 },
      { name: "Marker", data: rec.marker, style: "normal", weight: 400 },
      { name: "Bangers", data: rec.bangers, style: "normal", weight: 400 },
      { name: "Rubik", data: rec.rubik, style: "normal", weight: 400 },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: salida } }).render().asPng();
  // JPEG de alta calidad con todo el color (4:4:4): Facebook convierte todo a JPEG; si ya llega así, lo toca menos.
  const jpg = await sharp(png).jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
  // X-Foto: 1 si la tarjeta lleva la foto real de la nota; 0 si salió con fondo de color (no se debe publicar).
  const headers = { "Content-Type": "image/jpeg", "Cache-Control": "public, s-maxage=86400, immutable", "X-Foto": foto ? "1" : "0",
    // Tamaño de la foto ORIGINAL del medio: /api/auto prefiere fotos grandes (las chicas se ven borrosas al ampliarlas).
    "X-Foto-Ancho": String(original?.meta?.width || 0), "X-Foto-Alto": String(original?.meta?.height || 0), "X-Foto-Nitidez": String(nitida) };
  if (q.get("dl") === "1") headers["Content-Disposition"] = `attachment; filename="testigo-${id}.jpg"`;
  return new Response(jpg, { headers });
}
