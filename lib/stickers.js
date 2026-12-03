// Stickers dibujados a mano en SVG (propios, sin licencias) para los diseños de tendencia de las tarjetas.
// Cada función devuelve un data URI listo para <img src>.
const uri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

// Estallido tipo cómic con texto opcional dibujado aparte (en satori).
export function estallido(color = "#ffd400", borde = "#111", puntas = 14) {
  const pts = [];
  for (let i = 0; i < puntas * 2; i++) {
    const a = (Math.PI * i) / puntas, r = i % 2 ? 300 : 400;
    pts.push(`${(400 + r * Math.cos(a)).toFixed(1)},${(400 + r * Math.sin(a)).toFixed(1)}`);
  }
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><polygon points="${pts.join(" ")}" fill="${color}" stroke="${borde}" stroke-width="22" stroke-linejoin="round"/></svg>`);
}

// Flecha a mano alzada.
export function flecha(color = "#fff") {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><path d="M20 230 C 90 120, 200 60, 340 70" fill="none" stroke="${color}" stroke-width="22" stroke-linecap="round"/><path d="M270 20 L 350 70 L 285 135" fill="none" stroke="${color}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
}

// Trazo de marcador (subrayado) ondulado.
export function subrayado(color = "#ff2d55") {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 60"><path d="M10 38 C 120 10, 220 52, 330 26 S 520 18, 590 30" fill="none" stroke="${color}" stroke-width="18" stroke-linecap="round"/></svg>`);
}

// Círculo garabateado.
export function garabato(color = "#ff2d55") {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 300"><path d="M260 30 C 120 20, 20 80, 30 160 C 40 250, 220 285, 360 255 C 480 230, 500 120, 420 70 C 360 30, 230 25, 150 55" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"/></svg>`);
}

// Destellos (sparkles) de tres estrellas.
export function destellos(color = "#fff") {
  const estrella = (x, y, s) => `<path d="M${x} ${y - s} C ${x + s * 0.15} ${y - s * 0.15}, ${x + s * 0.15} ${y - s * 0.15}, ${x + s} ${y} C ${x + s * 0.15} ${y + s * 0.15}, ${x + s * 0.15} ${y + s * 0.15}, ${x} ${y + s} C ${x - s * 0.15} ${y + s * 0.15}, ${x - s * 0.15} ${y + s * 0.15}, ${x - s} ${y} C ${x - s * 0.15} ${y - s * 0.15}, ${x - s * 0.15} ${y - s * 0.15}, ${x} ${y - s} Z" fill="${color}"/>`;
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">${estrella(110, 120, 90)}${estrella(240, 60, 45)}${estrella(230, 230, 38)}</svg>`);
}

// Tira de cinta adhesiva semitransparente con bordes dentados.
export function cinta(color = "#f4e9c8") {
  let d = "M0 8";
  for (let y = 8; y <= 72; y += 8) d += ` L${y % 16 ? 8 : 0} ${y}`;
  d += " L320 80";
  for (let y = 72; y >= 8; y -= 8) d += ` L${y % 16 ? 312 : 320} ${y}`;
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 88"><path d="${d} L0 8 Z" transform="translate(0,0)" fill="${color}" fill-opacity="0.82"/></svg>`);
}

// Papel con borde superior rasgado (para pegar el titular).
export function papelRasgado(ancho, alto, color = "#fbfaf6", semilla = 1) {
  let d = `M0 ${alto} L0 30`;
  let s = semilla;
  for (let x = 0; x <= ancho; x += 24) {
    s = (s * 9301 + 49297) % 233280;
    d += ` L${x} ${10 + (s / 233280) * 26}`;
  }
  d += ` L${ancho} ${alto} Z`;
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}"><path d="${d}" fill="${color}"/></svg>`);
}

// Globo de diálogo.
export function globo(color = "#fff") {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 300"><path d="M60 20 H440 Q480 20 480 60 V190 Q480 230 440 230 H170 L90 290 L110 230 H60 Q20 230 20 190 V60 Q20 20 60 20 Z" fill="${color}"/></svg>`);
}

// Trama de puntos (semitono) para el estilo cómic.
export function semitono(ancho, alto, color = "#000", opacidad = 0.25) {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><defs><pattern id="p" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="5" fill="${color}" fill-opacity="${opacidad}"/></pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`);
}

// Corte diagonal de color (bloque inferior inclinado).
export function diagonal(ancho, alto, color) {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}"><polygon points="0,${alto * 0.22} ${ancho},0 ${ancho},${alto} 0,${alto}" fill="${color}"/></svg>`);
}
