// Encuadre de la foto al recuadro de la tarjeta (w×h) SIN CORTAR ROSTROS.
// 1) Busca caras (lib/caras.js). Si todas caben en el recorte, mueve la ventana para incluirlas completas
//    (con pelo y barbilla) y deja aire arriba.
// 2) Si las caras no caben (dos personas en extremos, collages), pone la foto entera a todo lo ancho sobre
//    un fondo de la misma foto difuminada: nadie queda cortado y el recuadro sigue lleno.
// 3) Si no hay caras detectables (perfiles, tres cuartos), centra la ventana donde hay más tono de piel;
//    si tampoco hay piel, recorte al centro (o un poco arriba en fotos verticales, donde suelen ir las cabezas).
import sharp from "sharp";
import { detectarCaras } from "./caras.js";

const lim = (v, a, b) => Math.max(a, Math.min(b, v));

// Mejor posición (fracción 0..1 del inicio) para una ventana de tamaño `frac` sobre el eje x,
// maximizando los píxeles con tono de piel (más peso arriba). null si casi no hay piel.
async function ventanaPiel(buf, frac) {
  const { data, info } = await sharp(buf, { failOn: "none" }).resize(120, 120, { fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cols = new Float64Array(info.width);
  let total = 0;
  for (let y = 0; y < info.height; y++) {
    const peso = 1 - 0.6 * (y / info.height);
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 3, r = data[i], g = data[i + 1], b = data[i + 2];
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      if (Y > 50 && cb >= 77 && cb <= 127 && cr >= 138 && cr <= 173 && r > g && r > b) { cols[x] += peso; total += peso; }
    }
  }
  if (total < info.width * info.height * 0.01) return null;
  const cubreEn = (ini) => { let t = 0; const a = Math.round(ini * info.width), b = Math.round((ini + frac) * info.width); for (let x = a; x < b && x < info.width; x++) t += cols[x]; return t / total; };
  const n = Math.max(1, Math.round(frac * info.width));
  let suma = 0, mejor = -1, pos = 0;
  for (let x = 0; x < info.width; x++) {
    suma += cols[x];
    if (x >= n) suma -= cols[x - n];
    if (x >= n - 1 && suma > mejor) { mejor = suma; pos = x - n + 1; }
  }
  // `cubre`: qué parte de la piel queda dentro de la ventana (poca = gente repartida a los lados).
  return { pos: pos / info.width, cubre: mejor / total, cubreEn };
}

async function fotoCompleta(buf, iw, ih, region, w, h) {
  const fondo = await sharp(buf, { failOn: "none" })
    .resize(w, h, { fit: "cover" })
    .blur(28)
    .modulate({ brightness: 0.7 })
    .toBuffer();
  const rw = region.width, rh = region.height;
  const escala = Math.min(w / rw, h / rh);
  const fw = Math.round(rw * escala), fh = Math.round(rh * escala);
  const nitida = await sharp(buf, { failOn: "none" })
    .extract(region)
    .resize(fw, fh, { kernel: "lanczos3" })
    .toBuffer();
  // Un poco arriba del centro: abajo va el texto de la tarjeta.
  const top = Math.round((h - fh) * 0.3), left = Math.round((w - fw) / 2);
  return sharp(fondo).composite([{ input: nitida, top, left }]).png().toBuffer();
}

export async function encuadre(buf, iw, ih, w, h, diag = []) {
  const razon = w / h;
  const recortar = (region) =>
    sharp(buf, { failOn: "none" }).extract(region).resize(w, h, { fit: "fill", kernel: "lanczos3" }).png().toBuffer();

  const detectadas = await detectarCaras(buf, 10);
  let caras = detectadas.filter((c) => c.s >= 0.03);
  const todas = detectadas.filter((c) => c.s >= 0.015).length;
  if (caras.length) {
    const mayor = Math.max(...caras.map((c) => c.s));
    caras = caras.filter((c) => c.s >= mayor * 0.4); // fuera las caritas del público de fondo
  }
  // Caja de cada cabeza en píxeles: la detección cubre ojos-boca; se agranda para pelo y barbilla.
  const cabezas = caras.map((c) => {
    const lado = c.s * iw;
    return { x0: c.x * iw - lado * 0.85, x1: c.x * iw + lado * 0.85, y0: c.y * ih - lado * 1.15, y1: c.y * ih + lado * 0.95, peso: lado * lado * Math.min(c.q, 100) };
  });
  diag.push(`caras:${caras.length}`);

  if (iw / ih > razon) {
    // Foto más ancha que el recuadro: se recorta a lo ancho.
    const cw = Math.round(ih * razon);
    let left = Math.round((iw - cw) / 2);
    const entera = () => fotoCompleta(buf, iw, ih, { left: 0, top: 0, width: iw, height: ih }, w, h);
    if (cabezas.length && (todas >= 3 || Math.max(...caras.map((c) => c.s)) < 0.06)) {
      // Solo caras chicas: escena amplia (mitin, grupo, público). Al recortar se perdería al protagonista
      // si es el que no se detectó (p. ej. de tres cuartos), así que va la foto entera.
      diag.push("modo:completa-escena");
      return entera();
    }
    if (cabezas.length) {
      const L = Math.max(0, Math.min(...cabezas.map((c) => c.x0))), R = Math.min(iw, Math.max(...cabezas.map((c) => c.x1)));
      if (R - L > cw) {
        const m = (R - L) * 0.08;
        const x0 = Math.round(Math.max(0, L - m)), x1 = Math.round(Math.min(iw, R + m));
        diag.push("modo:completa");
        return fotoCompleta(buf, iw, ih, { left: x0, top: 0, width: x1 - x0, height: ih }, w, h);
      }
      const pt = cabezas.reduce((a, c) => a + c.peso, 0);
      const centro = cabezas.reduce((a, c) => a + ((c.x0 + c.x1) / 2) * c.peso, 0) / pt;
      left = Math.round(lim(lim(centro - cw / 2, R - cw, L), 0, iw - cw));
      // ¿El recorte deja fuera mucha piel? Hay otra persona que el detector no vio (p. ej. de tres cuartos).
      const p = await ventanaPiel(buf, cw / iw);
      const cubre = p ? p.cubreEn(left / iw) : 1;
      if (cubre < 0.6) { diag.push(`modo:completa-fuera(${cubre.toFixed(2)})`); return entera(); }
      diag.push(`modo:caras(${cubre.toFixed(2)})`);
    } else {
      const p = await ventanaPiel(buf, cw / iw);
      if (!p) diag.push("modo:centro");
      else if (p.cubre >= 0.7) { left = Math.round(lim(p.pos * iw, 0, iw - cw)); diag.push("modo:piel"); }
      else { diag.push(`modo:completa-piel(${p.cubre.toFixed(2)})`); return entera(); }
    }
    return recortar({ left, top: 0, width: cw, height: ih });
  }

  // Foto más alta que el recuadro: se recorta a lo alto.
  const ch = Math.round(iw / razon);
  let top = Math.round((ih - ch) * 0.3);
  if (cabezas.length) {
    const T = Math.max(0, Math.min(...cabezas.map((c) => c.y0))), B = Math.min(ih, Math.max(...cabezas.map((c) => c.y1)));
    if (B - T > ch) {
      diag.push("modo:completa");
      return fotoCompleta(buf, iw, ih, { left: 0, top: 0, width: iw, height: ih }, w, h);
    }
    top = Math.round(lim(lim(T - ch * 0.12, B - ch, T), 0, ih - ch));
    diag.push("modo:caras");
  } else diag.push("modo:arriba");
  return recortar({ left: 0, top, width: iw, height: ch });
}
