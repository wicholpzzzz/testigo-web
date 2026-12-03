import { bonoTendencia } from "./tendencias";
import SEMANA from "./temas-semana.json";
import HOY from "./temas-hoy.json";

// Temas que el estudio semanal detectó que conectan con la audiencia (lib/temas-semana.json).
const sinAcentos = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Un tema con "seccion" solo suma en ese turno (p. ej. GTA 6 en Cultura pop, no en México).
function bonoSemana(titulo, seccion) {
  const t = sinAcentos(titulo);
  let mejor = 0;
  for (const tema of SEMANA.temas || []) {
    if (tema.seccion && tema.seccion !== seccion) continue;
    if ((tema.palabras || []).some((w) => t.includes(sinAcentos(w)))) mejor = Math.max(mejor, Number(tema.peso) || 1);
  }
  // ×3: un tema que la audiencia ya demostró que le interesa pesa como 3–6 medios más (antes casi no movía el ranking).
  return mejor * 3;
}
// Noticias que Cerebros / City Reynosa publicaron HOY y TESTIGO aún no (lib/temas-hoy.json, tarea cada 2-3 h).
// Cada tema pide que el titular tenga al menos `minimo` (2 por defecto) de sus palabras: así solo cuenta la MISMA noticia.
// Pesa +10 (más que casi cualquier noticia por número de medios) y caduca 12 h después de actualizarse.
function bonoHoy(titulo, seccion, ahora) {
  if (!HOY.actualizado || ahora - Date.parse(HOY.actualizado) > 12 * 3600e3) return 0;
  const t = sinAcentos(titulo);
  for (const tema of HOY.temas || []) {
    if (tema.seccion && tema.seccion !== seccion) continue;
    const hay = (tema.palabras || []).filter((w) => t.includes(sinAcentos(w))).length;
    if (hay >= (tema.minimo || 2)) return 10;
  }
  return 0;
}
// "Las más sonadas": la noticia que más medios distintos están cubriendo a la vez.
// Puntaje = medios distintos con un titular parecido (palabras clave en común) + bono por etiqueta.
const VACIAS = new Set("para como esta este estos estas sobre entre desde hasta tras ante contra durante donde cuando porque pero sino tambien despues antes mientras luego segun sera seran fueron habia tiene tienen hace hacer dijo dice ante nuevo nueva nuevos nuevas mexico estados unidos".split(" "));

export function palabras(t) {
  return new Set(
    t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length >= 4 && !VACIAS.has(w))
  );
}

export function parecido(a, b) {
  let comun = 0;
  for (const w of a) if (b.has(w)) comun++;
  return comun >= 2 && comun / Math.min(a.size, b.size) >= 0.34;
}

export function masSonadas(noticias, seccion, desde, trends = []) {
  const conPalabras = noticias.map((n) => ({ n, p: palabras(n.titulo) }));
  // Fuera transmisiones en vivo / minuto a minuto: no son una nota para publicar.
  const VIVO = /(en vivo|en directo|minuto a minuto|\blive\b|s[ií]guel[ao])/i;
  // Fuera notas de servicio que salen todos los días (no son noticia aunque las publiquen muchos medios).
  const RUTINA = /(calidad del aire|hoy no circula|doble hoy no circula|clima (de )?hoy|pron[oó]stico del clima|tipo de cambio|precio del d[oó]lar|precio de la gasolina|gasolina hoy|hor[oó]scopo|resultados? de la loter[ií]a|melate|chispazo|cartelera|d[oó]nde ver|a qu[eé] hora (juega|es|ver)|canal y horario|en qu[eé] canal|temblor hoy|sismo hoy|loter[ií]a nacional|sorteo (mayor|superior|zodiaco|gordo|magno)|pron[oó]sticos para la asistencia|temperatura m[aá]xima|se pronostica (una )?temperatura|rebajas de hasta|descuentos de hasta|liga peruana|v[oó]ley)/i;
  // En "México" solo notas de México: fuera las de otro país que llegan por medios mexicanos (p. ej. El País México).
  const EXTRANJERO = /(estados unidos|ee.? ?uu|eua(?![a-z])|nueva york|new york|washington|wall street|silicon valley|california|texas|florida|trump|nvidia|apple|google|microsoft|tesla|amazon|meta(?![a-z])|espa[ñn]a|espa[ñn]ol(es|as)?|madrid|barcelona|argentin|colombi|per[uú](?![a-z])|peruan|venezol|chile(?![a-z])|chilen|ecuador|bolivia|uruguay|paraguay|cuba(?![a-z])|cuban|guatemal|honduras|el salvador|nicaragua|panam[aá]|brasil|francia|alemania|italia|reino unido|londres|ucrania|rusia|israel|gaza|ir[aá]n(?![a-z])|china|taiw[aá]n|jap[oó]n|corea|india(?![a-z])|canad[aá]|papa le[oó]n|vaticano)/i;
  const MEXICANO = /(m[eé]xic|mexican|cdmx|sheinbaum|morena(?![a-z])|edomex|jalisco|nuevo le[oó]n|monterrey|tamaulipas|reynosa|guadalajara|puebla|veracruz|oaxaca|chiapas|guerrero|michoac[aá]n|sinaloa|sonora|chihuahua|coahuila|yucat[aá]n|quintana roo|canc[uú]n|baja california|tijuana|pemex|cfe(?![a-z])|imss|issste)/i;
  // En "Deportes" solo deporte de verdad (el clasificador a veces mete promociones, premios o protestas).
  const DEPORTE = /(f[uú]tbol|futbol|liga mx|liguilla|gol(es)?(?![a-z])|partido|selecci[oó]n|mundial|copa(?![a-z])|champions|premier|laliga|nba|nfl|mlb|wnba|b[eé]isbol|beisbol|box(eo|eador)?(?![a-z])|ufc|tenis|f[oó]rmula 1|f1(?![a-z0-9])|checo p[eé]rez|am[eé]rica(?! latina)|chivas|tigres|rayad[oa]s|pumas|cruz azul|toluca|monterrey|santos laguna|le[oó]n fc|real madrid|bar[cç]a|barcelona fc|jugador|entrenador|t[eé]cnico|director t[eé]cnico|torneo|campeonato|medalla|ol[ií]mpic|atleta|estadio|fichaje|lesi[oó]n|marat[oó]n|nascar|golf|grand slam|super bowl|serie mundial)/i;
  // Videojuegos solo en Cultura pop (un medio general a veces los manda a "México").
  const JUEGOS = /(videojuego|gta|grand theft auto|vice city|rockstar games|playstation|xbox|nintendo|game awards)/i;
  const delPais = (n) =>
    (seccion === "pop" || !JUEGOS.test(n.titulo)) && (seccion !== "mexico" || !EXTRANJERO.test(n.titulo) || MEXICANO.test(n.titulo)) && (seccion !== "deportes" || DEPORTE.test(n.titulo));
  const ahora = Date.now();
  // Una noticia que la competencia publicó hoy vale aunque sea anterior al turno pasado (hasta 12 h).
  const candidatas = conPalabras.filter(({ n }) => (n.seccion === seccion || (seccion === "pop" && n.seccion === "hollywood")) && (n.fecha >= desde || (n.fecha >= ahora - 12 * 3600e3 && bonoHoy(n.titulo, seccion, ahora))) && n.imagen && !VIVO.test(n.titulo) && !RUTINA.test(n.titulo) && delPais(n));
  return candidatas
    .map(({ n, p }) => {
      const medios = new Set([n.fuente]);
      for (const o of conPalabras) if (o.n !== n && o.n.fecha >= desde - 6 * 3600e3 && parecido(p, o.p)) medios.add(o.n.fuente);
      // Las noticias ya llegan sin duplicados: n.medios guarda cuántos medios la publicaron (lib/duplicados.js).
      const cuantos = Math.max(medios.size, n.medios || 1);
      const bono = n.etiqueta === "URGENTE" ? 0.6 : n.etiqueta === "DE ÚLTIMA HORA" ? 0.3 : 0;
      const tendencia = bonoTendencia(n.titulo, trends);
      const semana = bonoSemana(n.titulo, seccion);
      const competencia = bonoHoy(n.titulo, seccion, ahora);
      return { n, puntos: cuantos + bono + tendencia + semana + competencia, medios: cuantos, tendencia, semana, competencia };
    })
    .sort((a, b) => b.puntos - a.puntos || b.medios - a.medios || b.n.fecha - a.n.fecha);
}
