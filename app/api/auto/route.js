// Publicación automática (la llama Make): devuelve la noticia más sonada de la sección del turno,
// con el texto estilo Cerebros y la URL firmada de la tarjeta (uno de los 15 diseños).
// 13-nov (pedido del usuario): 15 turnos al día, uno cada 70 min de 7:00 a 23:20 (hora de CDMX), SIN madrugada
// (las de 12–6 am casi no las veía nadie; Cerebros tampoco publica a esa hora). Reparto: 4 México, 4 Reynosa,
// 2 Deportes, 2 Mundo, 2 EE. UU. y (18-nov) 1 de Cultura pop a las 19:50 (videojuegos, cine, series: lo que más comparte Cerebros). Cada sección ve solo lo publicado desde su turno anterior, así no se repite.
// Si Reynosa no tiene nada, se publica México.
import { obtenerNoticias } from "../../../lib/noticias";
import { masSonadas } from "../../../lib/sonadas";
import { fotoVieja } from "../../../lib/fotovieja";
import { fotoRevisada } from "../../../lib/revisarfoto";
import { tendencias } from "../../../lib/tendencias";
import { textoPublicacion } from "../../../lib/resumen";
import { firmar, claveAuto } from "../../../lib/firma";
import { ultimoError, ultimoProveedor, redactar, modelosGemini } from "../../../lib/redactar";
import { mismoTitular, mismoTexto } from "../../../lib/duplicados";
import { COMERCIAL } from "../../../lib/limpiar";

// Memoria de lo ya publicado (10-dic-2026): cada nota elegida se anota en un canal ntfy aparte
// (NTFY_TEMA + "-publicadas", nadie lo sigue, así que no suena el celular). ntfy guarda 12 h: basta para
// no repetir una noticia el mismo día aunque otro medio la vuelva a sacar o Reynosa caiga a México.
const canalPublicadas = () => {
  const t = (process.env.NTFY_TEMA || "").trim();
  return t ? `${t}-publicadas` : "";
};
async function yaPublicadas() {
  const c = canalPublicadas();
  if (!c) return [];
  const txt = await fetch(`https://ntfy.sh/${encodeURIComponent(c)}/json?poll=1&since=12h`, { signal: AbortSignal.timeout(8000), cache: "no-store" })
    .then((r) => (r.ok ? r.text() : "")).catch(() => "");
  return txt.split(/\r?\n/).map((l) => { try { return JSON.parse(JSON.parse(l).message || "null"); } catch { return null; } }).filter((x) => x && x.titulo);
}
async function anotarPublicada(n, titulo, texto) {
  const c = canalPublicadas();
  if (!c) return;
  await fetch(`https://ntfy.sh/${encodeURIComponent(c)}`, { method: "POST", body: JSON.stringify({ id: n.id, titulo: titulo || n.titulo, texto: String(texto || "").slice(0, 400) }), signal: AbortSignal.timeout(8000) }).catch(() => null);
}

export const dynamic = "force-dynamic";
export const maxDuration = 300; // leer ~30 medios, traducir y comprobar fotos puede pasar de 60 s en frío

const INICIO = 7 * 60; // 7:00 am
const PASO = 70; // minutos entre publicaciones
const ORDEN = ["mexico", "reynosa", "deportes", "mundo", "mexico", "reynosa", "eeuu", "deportes", "mexico", "reynosa", "mundo", "pop", "mexico", "reynosa", "eeuu"];

// Horas que una sección no ha publicado antes del turno `i` (desde su turno anterior, aunque sea de ayer).
function ventanaHoras(i) {
  const sec = ORDEN[i];
  for (let k = 1; k <= ORDEN.length; k++) {
    const j = (i - k + ORDEN.length) % ORDEN.length;
    if (ORDEN[j] === sec) {
      const minutos = j < i ? (i - j) * PASO : (i + ORDEN.length - j) * PASO + (24 * 60 - ORDEN.length * PASO);
      return Math.max(2, minutos / 60);
    }
  }
  return 12;
}

export async function GET(req) {
  const url = new URL(req.url);
  const q = url.searchParams;
  if (!claveAuto() || q.get("clave") !== claveAuto()) return new Response("No autorizado", { status: 401 });
  if (q.get("webhook") === "1") {
    // Diagnóstico sin revelar la dirección: solo el dominio y si tiene forma de webhook de Make.
    const w = (process.env.MAKE_WEBHOOK || "").replace(/\s+/g, "");
    let dominio = "";
    try { dominio = new URL(w).host; } catch { dominio = w ? "no es una URL" : "vacía"; }
    const ruta = (() => { try { return new URL(w).pathname.slice(1); } catch { return ""; } })();
    return Response.json({
      dominio,
      esWebhookMake: /^https:\/\/hook\.[a-z0-9]+\.make\.com\/[a-z0-9]{20,}$/i.test(w),
      largoTotal: w.length, largoRuta: ruta.length, // una dirección correcta mide 58 y su ruta 32
      rutaSoloLetrasYNumeros: /^[a-z0-9]+$/i.test(ruta),
      tieneComillas: /["'“”]/.test(w), tienePuntosSuspensivos: /…|\.\.\./.test(w), tieneEspacios: /\s/.test(process.env.MAKE_WEBHOOK || ""),
    });
  }
  if (q.get("modelos") === "1") return Response.json({ gemini: await modelosGemini().catch((e) => [String(e)]) });
  if (q.get("probar") === "1") {
    const r = await redactar({ titulo: "¿Qué estados tendrán heladas?", cuerpo: "El Servicio Meteorológico Nacional prevé heladas de -5 a 0 grados en Chihuahua, Durango y Zacatecas por el frente frío 5." });
    return Response.json({ funciona: Boolean(r?.texto), proveedor: r?.texto ? ultimoProveedor : "", resultado: r, error: ultimoError });
  }
  if ((process.env.AUTO_PAUSA || "").trim() === "1") return Response.json({ publicar: false, motivo: "pausado" });

  const ahora = Date.now();
  const mx = new Date(ahora - 6 * 3600e3);
  const minutoDelDia = mx.getUTCHours() * 60 + mx.getUTCMinutes();
  // Make dispara cerca de la hora del turno (con unos minutos de variación): se toma el turno más cercano.
  const calc = Math.round((minutoDelDia - INICIO) / PASO);
  if (q.get("turno") == null && (calc < 0 || calc >= ORDEN.length)) {
    return Response.json({ publicar: false, motivo: "fuera de horario (solo de 7:00 a 23:20)" });
  }
  const turno = q.get("turno") != null ? Number(q.get("turno")) % ORDEN.length : calc;
  let seccion = q.get("seccion") || ORDEN[turno];
  let desde = ahora - ventanaHoras(turno) * 3600e3;

  const [noticias, trends, publicadas] = await Promise.all([obtenerNoticias({}), tendencias(), yaPublicadas()]);
  // Fuera lo que ya salió en las últimas 12 h (mismo id o mismo tema) y las notas comerciales.
  const repetida = (n) => publicadas.some((p) => p.id === n.id || mismoTitular(p.titulo, n.titulo));
  const sirve = (x) => !COMERCIAL.test(x.n.titulo) && !repetida(x.n);
  let ranking = masSonadas(noticias, seccion, desde, trends).filter(sirve);
  if (!ranking.length && seccion === "reynosa") {
    seccion = "mexico";
    desde = ahora - 6 * 3600e3;
    ranking = masSonadas(noticias, seccion, desde, trends).filter(sirve);
  }
  if (!ranking.length) return Response.json({ publicar: false, motivo: `sin noticias de ${seccion} con foto` });
  // La primera del ranking cuyo titular quede bien: si pregunta algo, el texto lo responde
  // (o se le quita la pregunta); si todo el titular era una pregunta sin respuesta, se pasa a la siguiente.
  // Se prefiere una nota redactada (texto completo); si ninguna de las 3 primeras se redactó, la primera válida.
  // Regla del usuario: toda publicación lleva FOTO REAL. Se genera la tarjeta y se revisa X-Foto; sin foto, se salta.
  const base = process.env.URL_PUBLICA || url.origin;
  // 18-nov (pedido del usuario: "la misma calidad de foto que Cerebros"): Cerebros usa fotos limpias de ≥1440 px.
  // Se prefiere una nota cuya foto original mida al menos 1000×560; fotos chicas, capturas de video o carteles
  // se ven borrosos al ampliarlos. Si ninguna de las 6 primeras tiene foto grande, se usa la mejor que haya.
  const VIDEO = /^(informe desde|en video|video:|\[video\])|\|\s*video$/i;
  let elegido = null, primera = null, grande = null;
  // 19-nov (regla del usuario): fuera fotos de archivo (fecha vieja en la ruta del CDN): la foto debe ser reciente y del hecho.
  for (const cand of ranking.filter((x) => !VIDEO.test(x.n.titulo) && !fotoVieja(x.n.imagen)).slice(0, 6)) {
    // Revisor de fotos: la más reciente y del hecho exacto entre todos los medios; si ninguna sirve, se salta.
    const rev = await fotoRevisada(cand.n);
    if (rev?.ninguna) continue;
    const pub = await textoPublicacion(cand.n);
    if (!pub.titulo || (pub.texto || "").trim().length < 20) continue; // nunca publicar sin texto
    if (publicadas.some((p) => p.texto && mismoTexto(p.texto, pub.texto))) continue; // misma historia con otro titular
    if (COMERCIAL.test(pub.texto) && /walmart|amazon|didi|rappi|uber eats|samsung|liverpool|coppel|elektra|soriana|mercado libre|oxxo|cin[eé]polis|cinemex/i.test(pub.texto)) continue;
    const p = new URLSearchParams({ t: pub.titulo, s: cand.n.seccion, i: rev?.imagen || cand.n.imagen || "", l: rev?.imagen ? "" : cand.n.link, e: cand.n.etiqueta || "", id: cand.n.id });
    if (rev?.imagen2) p.set("i2", rev.imagen2);
    p.set("firma", await firmar(p));
    const imagen = `${base}/api/tarjeta?${p}`;
    // Comprobación rápida de foto con una versión chica de la tarjeta (la grande la pide Facebook después).
    const pc = new URLSearchParams(p); pc.delete("firma"); pc.set("w", "360"); pc.set("firma", await firmar(pc));
    const r = await fetch(`${base}/api/tarjeta?${pc}`, { signal: AbortSignal.timeout(25000) }).catch(() => null);
    if (!r?.ok || r.headers.get("x-foto") !== "1") continue;
    // Nitidez calibrada 18-nov con 28 fotos reales: agrandadas por el CDN del medio 34–50; de verdad grandes 65–99.
    const ancho = Number(r.headers.get("x-foto-ancho")), alto = Number(r.headers.get("x-foto-alto")), nit = Number(r.headers.get("x-foto-nitidez"));
    const fotoGrande = alto >= 560 && ((ancho >= 1000 && nit >= 60) || (ancho >= 2400 && nit >= 45));
    const opcion = { ...cand, ...pub, imagen, fotoGrande, fotoRevisada: rev ? rev.motivo || "ok" : "sin revisar" };
    primera ||= opcion;
    if (fotoGrande) grande ||= opcion;
    if (fotoGrande && pub.via !== "titular") { elegido = opcion; break; }
  }
  elegido ||= grande || primera;
  if (!elegido) return Response.json({ publicar: false, motivo: "ninguna nota del turno tiene foto real y titular válido" });
  const { n, medios, tendencia, competencia, texto, titulo, via, imagen } = elegido;
  // Se anota como publicada solo en las llamadas reales de Make (no en pruebas con ?ver=1, ?turno= o ?seccion=).
  if (q.get("ver") !== "1" && q.get("turno") == null && q.get("seccion") == null) await anotarPublicada(n, titulo, texto);

  return Response.json({
    publicar: true,
    seccion,
    turno,
    medios,
    tendencia,
    competencia,
    titulo,
    texto,
    via,
    imagen,
    fotoGrande: elegido.fotoGrande,
    fotoRevisada: elegido.fotoRevisada,
    redactor: q.get("ver") === "1" ? { clave: Boolean(process.env.ANTHROPIC_API_KEY), error: ultimoError } : undefined,
    tendenciasMx: q.get("ver") === "1" ? trends.slice(0, 10).map((t) => t.termino) : undefined,
    otras: q.get("ver") === "1" ? ranking.slice(1, 6).map((x) => ({ titulo: x.n.titulo, medios: x.medios, tendencia: x.tendencia, competencia: x.competencia, fuente: x.n.fuente })) : undefined,
  });
}
