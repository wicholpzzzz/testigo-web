// Detección de rostros ligera (port ESM de pico.js, MIT, github.com/tehnokv/picojs) para encuadrar las fotos
// sin cortar caras. Devuelve cajas en fracciones de la imagen: { x, y, s, q } (centro x/y, lado s relativo al ancho).
import sharp from "sharp";
import cascada from "./facefinder.js";

let clasificar = null;

function desempacar(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8;
  const tdepth = dv.getInt32(p, true); p += 4;
  const ntrees = dv.getInt32(p, true); p += 4;
  const hojas = 2 ** tdepth;
  const tcodes = [], tpreds = [], thresh = [];
  for (let t = 0; t < ntrees; t++) {
    tcodes.push(0, 0, 0, 0);
    for (let i = 0; i < 4 * hojas - 4; i++) tcodes.push(dv.getInt8(p + i));
    p += 4 * hojas - 4;
    for (let i = 0; i < hojas; i++) { tpreds.push(dv.getFloat32(p, true)); p += 4; }
    thresh.push(dv.getFloat32(p, true)); p += 4;
  }
  const tc = new Int8Array(tcodes), tp = new Float32Array(tpreds), th = new Float32Array(thresh);
  return (r, c, s, px, ldim) => {
    r *= 256; c *= 256;
    let root = 0, o = 0;
    for (let i = 0; i < ntrees; i++) {
      let idx = 1;
      for (let j = 0; j < tdepth; j++) {
        const k = root + 4 * idx;
        idx = 2 * idx + (px[((r + tc[k] * s) >> 8) * ldim + ((c + tc[k + 1] * s) >> 8)] <= px[((r + tc[k + 2] * s) >> 8) * ldim + ((c + tc[k + 3] * s) >> 8)] ? 1 : 0);
      }
      o += tp[hojas * i + idx - hojas];
      if (o <= th[i]) return -1;
      root += 4 * hojas;
    }
    return o - th[ntrees - 1];
  };
}

function agrupar(dets, iou) {
  dets.sort((a, b) => b[3] - a[3]);
  const traslape = (a, b) => {
    const r = Math.max(0, Math.min(a[0] + a[2] / 2, b[0] + b[2] / 2) - Math.max(a[0] - a[2] / 2, b[0] - b[2] / 2));
    const c = Math.max(0, Math.min(a[1] + a[2] / 2, b[1] + b[2] / 2) - Math.max(a[1] - a[2] / 2, b[1] - b[2] / 2));
    return (r * c) / (a[2] * a[2] + b[2] * b[2] - r * c);
  };
  const usado = new Array(dets.length).fill(false), grupos = [];
  for (let i = 0; i < dets.length; i++) {
    if (usado[i]) continue;
    let r = 0, c = 0, s = 0, q = 0, n = 0;
    for (let j = i; j < dets.length; j++) {
      if (!usado[j] && traslape(dets[i], dets[j]) > iou) {
        usado[j] = true; r += dets[j][0]; c += dets[j][1]; s += dets[j][2]; q += dets[j][3]; n++;
      }
    }
    grupos.push([r / n, c / n, s / n, q]);
  }
  return grupos;
}

export async function detectarCaras(buf, umbral = 20) {
  try {
    if (!clasificar) clasificar = desempacar(Buffer.from(cascada, "base64"));
    const { data, info } = await sharp(buf, { failOn: "none" })
      .rotate()
      .resize(640, 640, { fit: "inside", withoutEnlargement: true })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const nrows = info.height, ncols = info.width;
    // Se corre sobre la imagen y su espejo: el detector es sensible a la posición exacta y así es más estable.
    const espejo = Buffer.alloc(data.length);
    for (let r = 0; r < nrows; r++) for (let c = 0; c < ncols; c++) espejo[r * ncols + c] = data[r * ncols + (ncols - 1 - c)];
    const dets = [];
    const maxsize = Math.min(nrows, ncols);
    for (const [px, invertir] of [[data, false], [espejo, true]]) {
      for (let scale = 22; scale <= maxsize; scale *= 1.1) {
        const step = Math.max(0.1 * scale, 1) >> 0, off = (scale / 2 + 1) >> 0;
        for (let r = off; r <= nrows - off; r += step)
          for (let c = off; c <= ncols - off; c += step) {
            const q = clasificar(r, c, scale, px, ncols);
            if (q > 0) dets.push([r, invertir ? ncols - 1 - c : c, scale, q / 2]);
          }
      }
    }
    return agrupar(dets, 0.2)
      .filter((d) => d[3] >= umbral)
      .map(([r, c, s, q]) => ({ x: c / ncols, y: r / nrows, s: s / ncols, h: s / nrows, q }));
  } catch {
    return [];
  }
}
