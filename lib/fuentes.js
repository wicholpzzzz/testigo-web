// Medios que se revisan. "seccion" es la sección por defecto; las palabras clave pueden moverla (ver clasificar).
export const FUENTES = [
  // Reynosa / Tamaulipas (pocas fuentes locales con RSS abierto; El Mañana y Hoy Tamaulipas bloquean la lectura)
  { nombre: "Gobierno de Reynosa", url: "https://www.reynosa.gob.mx/feed/", seccion: "reynosa", dias: 2 },
  { nombre: "En Línea Directa", url: "https://www.enlineadirecta.info/category/reynosa/feed/", seccion: "reynosa", dias: 2 },
  { nombre: "El Universal", url: "https://www.eluniversal.com.mx/arc/outboundfeeds/rss/?outputType=xml", seccion: "mexico" },
  { nombre: "El Financiero", url: "https://www.elfinanciero.com.mx/arc/outboundfeeds/rss/?outputType=xml", seccion: "mexico" },
  { nombre: "Infobae México", url: "https://www.infobae.com/arc/outboundfeeds/rss/category/mexico/", seccion: "mexico" },
  { nombre: "El País México", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/mexico/portada", seccion: "mexico" },
  { nombre: "Expansión", url: "https://expansion.mx/rss", seccion: "mexico" },
  { nombre: "La Jornada", url: "https://www.jornada.com.mx/rss/edicion.xml", seccion: "mexico" },
  { nombre: "BBC Mundo", url: "https://feeds.bbci.co.uk/mundo/rss.xml", seccion: "mundo" },
  { nombre: "France 24", url: "https://www.france24.com/es/rss", seccion: "mundo" },
  { nombre: "El País América", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/america/portada", seccion: "mundo" },
  { nombre: "DW", url: "https://rss.dw.com/xml/rss-sp-all", seccion: "mundo" },
  { nombre: "Infobae", url: "https://www.infobae.com/arc/outboundfeeds/rss/", seccion: "mundo" },
  { nombre: "Fox News", url: "https://moxie.foxnews.com/google-publisher/latest.xml", seccion: "eeuu", idioma: "en" },
  { nombre: "Fox News Mundo", url: "https://moxie.foxnews.com/google-publisher/world.xml", seccion: "mundo", idioma: "en" },
  { nombre: "NPR", url: "https://feeds.npr.org/1001/rss.xml", seccion: "eeuu", idioma: "en" },
  { nombre: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml", seccion: "mundo", idioma: "en" },
  { nombre: "AS México", url: "https://feeds.as.com/mrss-s/pages/as/site/mexico.as.com/portada", seccion: "deportes" },
  { nombre: "Marca", url: "https://e00-marca.uecdn.es/rss/portada.xml", seccion: "deportes" },
  // Mundo con medios internacionales en inglés (se traducen solos; pedido del usuario 12-nov). CNN dejó de
  // actualizar su RSS en 2023 y CNN en Español bloquea la lectura automática, por eso no está.
  { nombre: "BBC News", url: "https://feeds.bbci.co.uk/news/world/rss.xml", seccion: "mundo", idioma: "en", max: 12 },
  { nombre: "The Guardian", url: "https://www.theguardian.com/world/rss", seccion: "mundo", idioma: "en", max: 12 },
  { nombre: "The New York Times", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", seccion: "mundo", idioma: "en", max: 12 },
  { nombre: "ABC News", url: "https://abcnews.go.com/abcnews/internationalheadlines", seccion: "mundo", idioma: "en", max: 10 },
  { nombre: "Sky News", url: "https://feeds.skynews.com/feeds/rss/world.xml", seccion: "mundo", idioma: "en", max: 6 },
  // Deportes ampliado (pedido del usuario 12-nov): ligas europeas, UEFA, NBA, MLB, NFL, tenis. ESPN bloquea la
  // lectura automática (verificación anti-robots); Récord, Mediotiempo y TUDN no tienen RSS público.
  { nombre: "Mundo Deportivo", url: "https://www.mundodeportivo.com/rss/futbol/internacional.xml", seccion: "deportes", max: 15 },
  { nombre: "Mundo Deportivo NBA", url: "https://www.mundodeportivo.com/rss/baloncesto/nba.xml", seccion: "deportes", max: 10 },
  { nombre: "Mundo Deportivo Tenis", url: "https://www.mundodeportivo.com/rss/tenis.xml", seccion: "deportes", max: 10 },
  { nombre: "AS", url: "https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/portada", seccion: "deportes", max: 15 },
  { nombre: "AS Tenis", url: "https://feeds.as.com/mrss-s/pages/as/site/as.com/section/tenis/portada", seccion: "deportes", max: 8 },
  { nombre: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/football/rss.xml", seccion: "deportes", idioma: "en", max: 10 },
  { nombre: "CBS Sports NBA", url: "https://www.cbssports.com/rss/headlines/nba/", seccion: "deportes", idioma: "en", max: 8 },
  { nombre: "CBS Sports MLB", url: "https://www.cbssports.com/rss/headlines/mlb/", seccion: "deportes", idioma: "en", max: 8 },
  { nombre: "Variety", url: "https://variety.com/feed/", seccion: "hollywood", idioma: "en" },
  { nombre: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/feed/", seccion: "hollywood", idioma: "en" },
  { nombre: "Deadline", url: "https://deadline.com/feed/", seccion: "hollywood", idioma: "en" },
  // Cultura pop (pedido del usuario 18-nov: lo que más comparte Cerebros = videojuegos, cine/series de sagas, tecnología viral)
  { nombre: "3DJuegos", url: "https://www.3djuegos.com/feedburner.xml", seccion: "pop", max: 12 },
  { nombre: "VidaExtra", url: "https://www.vidaextra.com/feedburner.xml", seccion: "pop", max: 12 },
  { nombre: "Espinof", url: "https://www.espinof.com/feedburner.xml", seccion: "pop", max: 12 },
  { nombre: "SensaCine", url: "https://www.sensacine.com/rss/noticias.xml", seccion: "pop", max: 12 },
  { nombre: "Cine Premiere", url: "https://www.cinepremiere.com.mx/feed", seccion: "pop", max: 8 },
  { nombre: "Xataka México", url: "https://www.xataka.com.mx/feedburner.xml", seccion: "pop", max: 10 },
  { nombre: "NASA", url: "https://www.nasa.gov/feed/", seccion: "ciencia", idioma: "en" },
];

export const SECCIONES = [
  { id: "mexico", nombre: "México", color: "#9F2241" },
  { id: "reynosa", nombre: "Reynosa", color: "#C0392B" },
  { id: "deportes", nombre: "Deportes", color: "#0B6E4F" },
  { id: "eeuu", nombre: "Estados Unidos", color: "#1F3A93" },
  { id: "mundo", nombre: "Mundo", color: "#2C3E50" },
  { id: "hollywood", nombre: "Hollywood", color: "#B8860B" },
  { id: "pop", nombre: "Cultura pop", color: "#D6247A" },
  { id: "ciencia", nombre: "Ciencia", color: "#5B2C83" },
];

// --- Clasificación en secciones ---
// 1) La sección que el propio medio pone en la dirección de la nota (/deportes/, /espectaculos/, /mundo/…).
// 2) Puntaje por palabras clave: el TITULAR pesa el triple que el resumen; gana la sección con más puntos.
// 3) Reynosa solo si el TITULAR habla de Reynosa/Tamaulipas. Columnas de opinión: "opinion" (se descartan).
const sinAcentos = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const RUTA = [
  ["opinion", /\/(opinion|opiniones|columnas?|editorial|blogs?)\//],
  ["deportes", /\/(deportes?|sports?|futbol|soccer|outkick-sports|nfl|nba|mlb|beisbol|boxeo|f1|tenis|golf|mundial)(\/|$)/],
  ["hollywood", /\/(espectaculos|entretenimiento|farandula|famosos|celebridades|gente|cine|musica|series|tv|television|cultura\/cine|teleshow|showbiz|movies|entertainment)(\/|$)/],
  ["pop", /\/(videojuegos?|gaming|games)(\/|$)/],
  ["ciencia", /\/(ciencia|ciencia-america|science|salud\/ciencia|espacio|astronomia)(\/|$)/],
  ["eeuu", /\/(us|estados-unidos|eeuu|ee-uu|ee-uu-y-canada|politics|us-news)(\/|$)/],
  ["mundo", /\/(mundo|internacional|world|america|america-latina|europa|asia|medio-oriente|africa|colombia|peru|argentina|venezuela|chile|espana|news)(\/|$)/],
  ["mexico", /\/(nacion|nacional|estados|politica-mexico|cdmx|metropoli|seguridad)(\/|$)/],
];

// Palabras clave por sección (sin acentos). Cada coincidencia suma 1 (x3 en el titular).
const PALABRAS = {
  reynosa: /\b(reynosa|rio bravo|tamaulipas|tamaulipec\w*|matamoros|nuevo laredo|ciudad victoria|tampico|valle hermoso|miguel aleman)\b/g,
  deportes: /\b(futbol\w*|liga mx|liguilla|nations league|liga de naciones|concacaf|fifa|uefa|conmebol|copa oro|eliminatoria\w*|goleador\w*|amistoso|tricolor|seleccionad[oa]s?|convocatoria|apertura \d{4}|clausura \d{4}|gol(es|eador)?|goleada|seleccion (mexicana|nacional)|mundial (de futbol|2026|femenil|sub)|champions|premier league|laliga|serie a|nfl|nba|wnba|mlb|beisbol|box(eo|eador)?|ufc|tenis|formula 1|f1|nascar|golf|atleta\w*|olimpic\w*|medall\w*|entrenador|director tecnico|delantero|portero|defensa central|fichaje|traspaso|jugador(a|es)?|club|dt|plantel|partido de (futbol|vuelta|ida)|estadio|torneo|campeonato|campeon\w*|playoffs?|super bowl|serie mundial|america vs|chivas|tigres|rayad[oa]s|pumas|cruz azul|toluca|monterrey fc|real madrid|barcelona|barca|manchester|liverpool|psg|messi|ronaldo|haaland|mbappe|checo perez|canelo)\b/g,
  hollywood: /\b(hollywood|actriz|actor(es)?|pelicula\w*|cine|taquilla|netflix|disney|marvel|warner|hbo|prime video|apple tv|estreno\w*|cantante|concierto|gira|album|grammy|latin grammy|oscar|emmy|globo de oro|serie|temporada|telenovela|reality|la mansion vip|la casa de los famosos|famos[oa]s?|celebridad\w*|influencer|tiktoker|youtuber|rapero|reggaeton\w*|banda|festival|rock fest|alfombra roja|broadway|trailer|spin-off|karol g|bad bunny|peso pluma|shakira|anuel|taylor swift|rosalia|luis miguel|belinda|christian nodal|kenia os|danna)\b/g,
  pop: /\b(videojuego\w*|gamer\w*|gameplay|gta|grand theft auto|rockstar|playstation|ps5|xbox|nintendo|switch 2|steam|fortnite|minecraft|pokemon|call of duty|game awards|consola\w*|marvel|avengers|spider-man|batman|superman|star wars|harry potter|james bond|anime|manga|chatgpt|openai|inteligencia artificial|iphone|elon musk|streamer|twitch|meme\w*|viral\w*)\b/g,
  ciencia: /\b(nasa|esa|cientific\w*|ciencia|telescopio|hubble|webb|galaxia\w*|planeta\w*|asteroide|cometa|astronom\w*|especie\w*|fosil\w*|dinosaurio\w*|arqueolog\w*|investigador\w*|estudio (revela|encuentra|sugiere)|descubr\w*|vacuna\w*|genetic\w*|adn)\b/g,
  eeuu: /\b(trump|casa blanca|washington|estados unidos|ee\.? ?uu|eua|estadounidense\w*|congreso de (ee|estados)|senado de (ee|estados)|democrat\w*|republican\w*|ice|fbi|cia|pentagono|nueva york|california|texas|florida|arizona|chicago|los angeles|miami|nvidia|apple|google|microsoft|tesla|amazon|wall street|reserva federal)\b/g,
  mundo: /\b(espana|madrid|argentina|colombia|peru|venezuela|chile|ecuador|bolivia|uruguay|paraguay|cuba|guatemala|honduras|el salvador|nicaragua|panama|brasil|francia|alemania|italia|reino unido|londres|ucrania|rusia|putin|kremlin|israel|gaza|hamas|iran|siria|libano|china|xi jinping|taiwan|japon|corea|india|pakistan|indonesia|filipinas|tailandia|vietnam|australia|canada|turquia|egipto|marruecos|nigeria|sudafrica|haiti|republica dominicana|puerto rico|portugal|holanda|paises bajos|belgica|suiza|suecia|noruega|polonia|grecia|irlanda|escocia|africa|europa|union europea|otan|onu|papa|leon xiv|vaticano)\b/g,
  mexico: /\b(mexico|mexican\w*|cdmx|sheinbaum|morena|pan|pri|edomex|jalisco|nuevo leon|monterrey|guadalajara|puebla|veracruz|oaxaca|chiapas|guerrero|michoacan|sinaloa|sonora|chihuahua|coahuila|yucatan|quintana roo|cancun|baja california|tijuana|pemex|cfe|imss|issste|sat|senado|diputados|scjn|ine|conagua|smn|guardia nacional|marina|sedena|banco del bienestar|ebrard|harfuch)\b/g,
};

function puntos(texto, re) {
  return (sinAcentos(texto).match(re) || []).length;
}

export function clasificar(item, fuente) {
  const titulo = item.titulo || "", resumen = item.resumen || "";
  let ruta = "";
  try { ruta = sinAcentos(new URL(item.link).pathname); } catch {}

  // Reynosa: solo si el TITULAR es de la región (aunque venga de un medio nacional o de una fuente local).
  if (puntos(titulo, PALABRAS.reynosa) > 0) return "reynosa";

  // Titular claramente deportivo (2+ términos de deporte): Deportes, aunque mencione a México
  // (p. ej. "Jamaica, el rival de México en la Nations League: sus goleadores…").
  if (puntos(titulo, PALABRAS.deportes) >= 2) return "deportes";

  const marcador = {};
  for (const [sec, re] of Object.entries(PALABRAS)) {
    if (sec === "reynosa") continue;
    marcador[sec] = puntos(titulo, re) * 3 + puntos(resumen, re);
  }
  // La sección que el medio puso en la URL pesa mucho; las fuentes temáticas (AS, Variety, NASA…) también.
  const deRuta = RUTA.find(([, re]) => re.test(ruta))?.[0];
  if (deRuta === "opinion") return "opinion";
  if (deRuta) marcador[deRuta] = (marcador[deRuta] || 0) + 5;
  // Fuentes temáticas (AS/Marca = deportes, Variety/Deadline/THR = espectáculos, NASA = ciencia) pesan más.
  const tematica = ["deportes", "hollywood", "pop", "ciencia"].includes(fuente.seccion);
  if (fuente.seccion && fuente.seccion !== "reynosa") marcador[fuente.seccion] = (marcador[fuente.seccion] || 0) + (tematica ? 4 : 2);

  // Si el titular habla de México, México gana los empates contra EE. UU./Mundo (p. ej. "Sheinbaum responde a Trump").
  const mx = puntos(titulo, PALABRAS.mexico);
  let mejor = fuente.seccion === "reynosa" ? "mexico" : fuente.seccion, max = -1;
  for (const [sec, v] of Object.entries(marcador)) {
    const ajuste = sec === "mexico" && mx > 0 ? 1.5 : 0;
    if (v + ajuste > max) { max = v + ajuste; mejor = sec; }
  }
  // Fuente local de Reynosa sin palabras de la región en el titular: casi siempre es de la ciudad igual.
  if (fuente.seccion === "reynosa" && max < 3) return "reynosa";
  return max > 0 ? mejor : fuente.seccion;
}

// --- Hollywood / espectáculos: solo noticias de artistas, nada de chisme (regla del usuario 12-nov) ---
// SÍ: premios (Grammy, Oscar…), estrenos, nuevas películas/series, cancelaciones, reemplazos, elencos, giras y
// conciertos, muertes, hospitalizaciones y sucesos serios de su vida. NO: romances, rupturas, pleitos, reality shows.
const ESPECTACULO_SI = /\b(actor(es)?|actriz|actrices|cantante\w*|cantautor\w*|rapero\w*|banda|grupo musical|director(a)? de cine|cineasta|pelicula\w*|cinta|serie\w*|temporada|estreno\w*|estrena\w*|trailer|avance|premio\w*|premiacion|grammy\w*|latin grammy|oscar\w*|emmy\w*|globo\w* de oro|bafta|cannes|venecia|berlinale|sundance|festival de cine|nominad\w*|nominacion\w*|ganador\w*|gana|homenaje|gira|tour|concierto\w*|album|disco|sencillo|cancion\w*|muere|murio|fallec\w*|muerte|luto|adios a|hospitalizad\w*|accidente|cancela\w*|cancelacion|reemplaz\w*|sustitu\w*|elenco|reparto|protagoniz\w*|interpretara|casting|secuela|precuela|spin-off|remake|reboot|adaptacion|taquilla|rodaje|filmacion|retiro|se retira|boda|se casa|embarazo|bebe|nacimiento|robo|asalt\w*|detenid\w*|arrest\w*|aprehension|juicio|tribunal|demanda\w*|sentencia|condena\w*|agresion|salud|cirugia|diagnostic\w*|enfermedad|cancer)\b/;
const ESPECTACULO_NO = /\b(novi[oa]s?|noviazgo|ruptura|rompimiento|truena|tronaron|terminaron|termino con|separacion|se separa\w*|divorci\w*|romance|romantic\w*|infidelidad|engan\w*|ex ?pareja|exnovi\w*|coquete\w*|beso|celos|pleito|pelea|acuso|acusa|insult\w*|indirecta|arremete|polemica|reaccionan|reaccionaron|redes sociales|se burla|exhibe|la mansion vip|la casa de los famosos|reality|rumor\w*|chisme\w*|que se sabe|que dijo)\b/;

export function espectaculoValido(n) {
  const t = sinAcentos(`${n.titulo} ${(n.resumen || "").slice(0, 200)}`);
  const titulo = sinAcentos(n.titulo);
  if (ESPECTACULO_NO.test(titulo)) return false; // chisme en el titular: fuera
  return ESPECTACULO_SI.test(t);
}
