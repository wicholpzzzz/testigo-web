// Una sola nota por noticia (pedido del usuario 12-nov): si varios medios publican lo mismo, se agrupan y se
// queda una. Cada nota se compara contra la PRINCIPAL del grupo (no en cadena), para no mezclar noticias
// distintas; luego una segunda pasada une grupos que quedaron partidos. Calibrado con ~300 notas reales.
const VACIAS = new Set("para como esta este estos estas sobre entre desde hasta tras ante contra durante donde cuando porque pero sino tambien despues antes mientras luego segun sera seran fueron habia tiene tienen hace hacer dijo dice nuevo nueva nuevos nuevas mexico estados unidos deja dejan enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre lunes martes miercoles jueves viernes sabado domingo cdmx".split(" "));
const COMUNES = new Set("el la los las un una en de del y o que por con su sus al lo ee uu eu dc ceo en vivo live".split(" "));
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const palabras = (t) => new Set(norm(t).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length >= 4 && !VACIAS.has(w)));
// Nombres propios: palabras con mayúscula que no van al inicio del titular.
const propios = (t) => new Set((String(t).match(/(?<!^)\b[A-ZÁÉÍÓÚÑ][\wáéíóúñ]{2,}/g) || []).map(norm).filter((w) => !COMUNES.has(w) && !VACIAS.has(w)));

function misma(a, b) {
  if (Math.abs(a.n.fecha - b.n.fecha) > 12 * 3600e3) return false;
  let c = 0; for (const w of a.p) if (b.p.has(w)) c++;
  let np = 0; for (const w of a.np) if (b.np.has(w)) np++;
  const r = c / Math.max(1, Math.min(a.p.size, b.p.size));
  return (c >= 3 && r >= 0.4) || (c >= 2 && r >= 0.6) || (np >= 2 && c >= 3);
}

// Prioridad para quedarse con una: escrita en español por el medio (no traducida) y la más reciente.
const mejor = (a, b) => ((a.original || "es") === "es") - ((b.original || "es") === "es") || a.fecha - b.fecha;

export function agrupar(notas) {
  const items = notas.map((n) => ({ n, p: palabras(n.titulo), np: propios(n.titulo) })).sort((a, b) => b.n.fecha - a.n.fecha);
  const grupos = [];
  for (const x of items) {
    const g = grupos.find((g) => misma(g[0], x));
    if (g) g.push(x); else grupos.push([x]);
  }
  // Segunda pasada: une grupos partidos si la principal de uno coincide con algún miembro del otro.
  for (let i = 0; i < grupos.length; i++) {
    for (let j = i + 1; j < grupos.length; j++) {
      if (grupos[j].some((m) => misma(grupos[i][0], m)) || grupos[i].some((m) => misma(grupos[j][0], m))) {
        grupos[i].push(...grupos[j]);
        grupos.splice(j--, 1);
      }
    }
  }
  return grupos.map((g) => {
    const elegida = g.map((x) => x.n).sort((a, b) => mejor(b, a))[0];
    elegida.medios = new Set(g.map((x) => x.n.fuente)).size;
    elegida.otrasFuentes = [...new Set(g.map((x) => x.n.fuente).filter((f) => f !== elegida.fuente))];
    // fotos de los otros medios que publicaron lo mismo: el revisor de fotos (lib/revisarfoto.js) elige entre todas
    elegida.alternas = g.filter((x) => x.n !== elegida).slice(0, 6).map((x) => ({ id: x.n.id, imagen: x.n.imagen || "", link: x.n.link, fuente: x.n.fuente }));
    return elegida;
  });
}

// ¿Dos titulares cuentan la misma noticia? (sin mirar la fecha). Lo usa /api/auto para no publicar
// dos veces lo mismo en el día (pasó del 2 al 7 de dic: Calderón, quinceañera de Madero, Waltz, heladas).
export function mismoTitular(a, b) {
  const x = { n: { fecha: 0 }, p: palabras(a), np: propios(a) };
  const y = { n: { fecha: 0 }, p: palabras(b), np: propios(b) };
  return misma(x, y);
}

// Lo mismo, pero con el texto ya redactado (los titulares de dos medios pueden no parecerse aunque sea
// la misma historia, p. ej. la quinceañera de Madero). Más estricto: 4+ nombres propios en común y
// al menos 45 % de palabras en común (calibrado con la quinceañera vs. dos notas distintas de Sheinbaum).
export function mismoTexto(a, b) {
  const pa = palabras(a), pb = palabras(b), na = propios(a), nb = propios(b);
  let c = 0; for (const w of pa) if (pb.has(w)) c++;
  let np = 0; for (const w of na) if (nb.has(w)) np++;
  return np >= 4 && c / Math.max(1, Math.min(pa.size, pb.size)) >= 0.45;
}
