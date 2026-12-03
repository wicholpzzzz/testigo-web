// Firma HMAC de los parámetros de una tarjeta para que Facebook (vía Make) pueda descargar la imagen
// sin la contraseña de la página. Sirve en middleware (edge) y en rutas (node): usa Web Crypto.
async function hmac(clave, texto) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

const canonico = (params) =>
  [...params.entries()].filter(([k]) => k !== "firma").sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join("&");

export const claveAuto = () => (process.env.AUTO_CLAVE || "").trim();

export async function firmar(params) {
  return hmac(claveAuto(), canonico(params));
}

export async function firmaValida(params) {
  const f = params.get("firma");
  if (!f || !claveAuto()) return false;
  return f === (await hmac(claveAuto(), canonico(params)));
}
