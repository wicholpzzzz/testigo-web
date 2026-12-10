// Revisa el texto que devuelve el redactor (Gemini/Claude) antes de publicarlo.
// 7-dic-2026: salió en Facebook un texto que empezaba a media frase y terminaba con "Length: 531"
// (el modelo dejó notas de trabajo). Si el texto trae ese tipo de basura o no parece una nota completa,
// se devuelve "" y se usa el siguiente redactor o, al final, el titular solo.
const META = /\b(length|longitud|caracteres|characters?|char(acter)? count|word count|n[uú]mero de palabras|conteo)\s*[:=]\s*\d+|^\s*(borrador|draft|versi[oó]n( final)?|texto final|respuesta|output|nota)\s*\d*\s*:/im;

export function limpiarRedaccion(texto) {
  let t = String(texto || "").replace(/\r/g, "").trim();
  // Comillas que envuelven TODO el texto (no las de una cita interna).
  const envuelto = t.match(/^["“«]([\s\S]*)["”»]$/);
  if (envuelto && !/["“”«»]/.test(envuelto[1])) t = envuelto[1].trim();
  if (!t || META.test(t)) return "";
  if (t.length < 40 || t.length > 900) return "";
  // Debe empezar como frase (mayúscula, número, ¿, ¡ o comilla) y terminar como frase.
  if (!/^[\p{Lu}\d¿¡"“«]/u.test(t)) return "";
  if (!/[.!?…"”»]$/.test(t)) return "";
  // Comillas sin cerrar = texto cortado.
  const abre = (t.match(/[“«]/g) || []).length, cierra = (t.match(/[”»]/g) || []).length;
  if (abre !== cierra || (t.match(/"/g) || []).length % 2) return "";
  return t;
}

// Notas comerciales (promociones de tiendas, cupones, códigos): no son noticia para TESTIGO.
// Pasó en la semana del 2 al 7 de dic: Walmart, DiDi Food y Samsung salieron publicadas.
export const COMERCIAL = /(promociones?|cupon(es)?|cup[oó]n|c[oó]digos? (de descuento|promocional)|descuentos?|rebajas|ofertas? (de|en|del|para)|cyber ?(week|monday)|hot sale|meses sin intereses|env[ií]o gratis|black friday)/i;
