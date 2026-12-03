// Frases "gancho" que invitan a entrar al link en vez de contar la noticia. Se quitan del titular y del resumen.
const GANCHO = new RegExp(
  "(?<![a-záéíóúñ])(?:" + [
    "aqu[ií] te (decimos|contamos|explicamos|ense[nñ]amos|compartimos|mostramos|dejamos|presentamos)",
    "te (decimos|contamos|explicamos|ense[nñ]amos|compartimos|mostramos|dejamos|presentamos|platicamos)",
    "(conoce|descubre|ent[eé]rate|checa|mira|revisa|consulta) (aqu[ií]|los detalles|todo|qu[eé]|c[oó]mo|cu[aá]ndo|d[oó]nde|cu[aá]les|el|la|los|las)",
    "(haz|da|dale) (clic|click)",
    "(clic|click) aqu[ií]",
    "(lee|leer|sigue leyendo|contin[uú]a leyendo)( m[aá]s| tambi[eé]n| aqu[ií]| la nota)?",
    "en (esta|la siguiente) nota",
    "en este (art[ií]culo|video|reportaje)",
    "a continuaci[oó]n",
    "no te (lo )?pierdas",
    "aqu[ií] (puedes|podr[aá]s|los detalles|el video|la lista|todo|lo que)",
    "te decimos",
    "lo que (debes|tienes que) saber",
    "toma nota",
    "minuto a minuto",
    "s[ií]gue(?:la|lo)?s? (?:aqu[ií] )?(?:en vivo|en directo)",
    "s[ií]guel[ao]s? aqu[ií]",
    "s[ií]guenos",
    "suscr[ií]bete",
    "read more",
    "click here",
  ].join("|") + ")", // palabra completa: "Reconoce" no cuenta como "conoce"
  "i"
);

export function esGancho(frase) {
  return GANCHO.test(frase);
}

// Quita las oraciones gancho de un texto
export function sinGanchos(texto) {
  const oraciones = String(texto || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+/);
  return oraciones.filter((o) => o.trim() && !esGancho(o)).join(" ").trim();
}

// Titulares tipo "¿Qué propone la nueva ley? Aquí te lo explicamos" o "...: te decimos cuándo"
export function titularLimpio(titulo) {
  let t = String(titulo || "").trim();
  const partes = t.split(/(?<=[?:;|!])\s+|\s+[|–—-]\s+/);
  if (partes.length > 1) {
    const buenas = partes.filter((p) => !esGancho(p));
    if (buenas.length && buenas.length < partes.length) t = buenas.join(" ").trim();
  }
  return t.replace(/[:;|–—-]\s*$/, "").trim();
}
