// Regla del usuario (19-nov): la foto debe ser RECIENTE y del hecho exacto (artista como se ve hoy, la junta de ese día).
// Muchos CDN guardan la fecha de subida en la ruta (/wp-content/uploads/2025/12/…, /2024-03-10/…). Si esa fecha
// tiene más de ~6 meses, la foto casi seguro es de archivo (escena de una película vieja, foto genérica).
export function fechaDeFoto(url) {
  const u = String(url || "");
  const m = u.match(/(?:^|[\/_-])(20[12]\d)[\/_-](0[1-9]|1[0-2])(?=[\/_-])/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, 1);
}
export function fotoVieja(url, ahora = Date.now(), dias = 180) {
  const f = fechaDeFoto(url);
  return f != null && ahora - f > dias * 24 * 3600e3;
}
