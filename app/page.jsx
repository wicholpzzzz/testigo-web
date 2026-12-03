"use client";
import { useEffect, useMemo, useState, useCallback } from "react";
import { fotoVieja } from "../lib/fotovieja";

const SECCIONES = [
  { id: "todas", nombre: "Todo" },
  { id: "competencia", nombre: "Cerebros / City Reynosa", color: "#F59E0B" },
  { id: "junta", nombre: "Sala de juntas", color: "#5D6B7A" },
  { id: "mexico", nombre: "México", color: "#9F2241" },
  { id: "reynosa", nombre: "Reynosa", color: "#C0392B" },
  { id: "deportes", nombre: "Deportes", color: "#0B6E4F" },
  { id: "eeuu", nombre: "Estados Unidos", color: "#1F3A93" },
  { id: "mundo", nombre: "Mundo", color: "#4A6278" },
  { id: "hollywood", nombre: "Hollywood", color: "#B8860B" },
  { id: "pop", nombre: "Cultura pop", color: "#D6247A" },
  { id: "ciencia", nombre: "Ciencia", color: "#7B4BA8" },
];
const TAGS = { reynosa: "#Reynosa", mexico: "#México", deportes: "#Deportes", eeuu: "#EstadosUnidos", mundo: "#Mundo", hollywood: "#Hollywood", pop: "#CulturaPop", ciencia: "#Ciencia" };
const CADA = 5 * 60 * 1000; // se actualiza sola cada 5 minutos

function hace(ms) {
  const m = Math.max(1, Math.round((Date.now() - ms) / 60000));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `hace ${h} h` : "ayer";
}
// cambios = lo que el usuario editó (titular y etiqueta de la imagen)
function urlTarjeta(n, extra = "", cambios = {}) {
  const fr = FOTOS[n.id]?.imagen;
  const p = new URLSearchParams({
    t: cambios.titulo ?? n.titulo, f: n.fuente, s: n.seccion, i: fr || n.imagen || "", l: fr ? "" : n.link,
    e: cambios.etiqueta ?? n.etiqueta ?? "", id: n.id,
  });
  // diseño elegido con "🎨 Otro diseño" (0-14); sin él, el servidor elige uno fijo para esa noticia
  if (FOTOS[n.id]?.imagen2) p.set("i2", FOTOS[n.id].imagen2);
  if (cambios.diseno != null) p.set("d", String(cambios.diseno));
  return `/api/tarjeta?${p.toString()}${extra}`;
}
const NDISENOS = 16; // 0-14 con titular; 15 = limpio (solo foto, estilo Cerebros; el de siempre)
const ETIQUETAS = ["URGENTE", "DE ÚLTIMA HORA", "DE REVISARSE", ""];
function leer(clave, porDefecto) {
  try { return JSON.parse(localStorage.getItem(clave)) ?? porDefecto; } catch { return porDefecto; }
}
function guardar(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch {}
}
// El texto que se publica es el mismo que usa la publicación automática: redactado con palabras propias a partir
// de la nota (sin copiar párrafos del medio) y respondiendo la pregunta del titular. Lo prepara /api/preparar.
const RESUMENES = {};
// Foto elegida por el revisor (reciente y del hecho exacto) al abrir la noticia: id -> { imagen, motivo } o { ninguna, motivo }
const FOTOS = {};
const TITULOS = {};
function textoPost(n) {
  return RESUMENES[n.id] || n.texto || `${n.titulo}.`;
}
function leerVistos() {
  try { return new Set(JSON.parse(localStorage.getItem("testigo-vistos") || "[]")); } catch { return new Set(); }
}
function guardarVistos(s) {
  try { localStorage.setItem("testigo-vistos", JSON.stringify([...s].slice(-800))); } catch {}
}

export default function Pagina() {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [seccion, setSeccion] = useState("todas");
  const [abierta, setAbierta] = useState(null);
  const [nota, setNota] = useState("");
  const [vistos, setVistos] = useState(new Set());
  const [, tic] = useState(0);
  // selección, edición y publicación en Facebook
  const [seleccion, setSeleccion] = useState({}); // id -> noticia (se guarda en este celular)
  const [publicadas, setPublicadas] = useState({}); // id -> enlace del post
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState({ titulo: "", etiqueta: "", texto: "" });
  const [vista, setVista] = useState({ titulo: "", etiqueta: "" }); // lo que muestra la vista previa
  const [fbListo, setFbListo] = useState(false);
  const [clave, setClave] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [resumiendo, setResumiendo] = useState(false);
  const [archivo, setArchivo] = useState(null); // imagen ya preparada para compartir (iPhone exige compartir al instante del toque)
  const [eliminadas, setEliminadas] = useState({}); // id -> true: noticias que quitaste de tu lista
  const [directoListo, setDirectoListo] = useState(false); // ¿ya está conectado el webhook de Make?
  const [enviando, setEnviando] = useState(false);
  const [enTarjeta, setEnTarjeta] = useState({}); // id -> "enviando" | mensaje de error (publicar desde la lista)
  // Apartar (19-nov): manda la imagen al menú de compartir del celular para publicarla desde la app de Facebook
  // Suite (gratis, sin gastar operaciones de Make). El texto queda copiado para pegarlo allá.
  const [apartadas, setApartadas] = useState({}); // id -> hora en que se apartó
  const [apartarAlAbrir, setApartarAlAbrir] = useState(false); // muestra las 2 opciones de Apartar al abrir
  const [destino, setDestino] = useState(""); // a dónde mandaste la última
  // En el celular (pedido del usuario 19-nov) la noticia abierta solo muestra Publicar (app de Facebook) y Eliminar.
  const [esCel, setEsCel] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 820px), (pointer: coarse)");
    const f = () => setEsCel(m.matches);
    f();
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);

  const cargar = useCallback(async (fresco) => {
    setCargando(true);
    try {
      const r = await fetch(`/api/noticias${fresco ? "?fresco=1" : ""}`, { cache: "no-store" });
      setDatos(await r.json());
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    setVistos(leerVistos());
    setSeleccion(leer("testigo-seleccion", {}));
    setPublicadas(leer("testigo-publicadas", {}));
    setEliminadas(leer("testigo-eliminadas", {}));
    setApartadas(leer("testigo-apartadas", {}));
    fetch("/api/publicar-ya").then((r) => r.json()).then((j) => setDirectoListo(Boolean(j.configurado))).catch(() => {});
    setClave(leer("testigo-clave", ""));
    fetch("/api/publicar").then((r) => r.json()).then((j) => setFbListo(Boolean(j.configurado))).catch(() => {});
    cargar(false);
    const t1 = setInterval(() => cargar(false), CADA);
    const t2 = setInterval(() => tic((x) => x + 1), 60000);
    return () => { clearInterval(t1); clearInterval(t2); };
  }, [cargar]);

  // abrir una noticia agrega un paso al historial: "atrás" o deslizar desde la orilla la cierra en vez de salir de la página
  function abrir(n, editar = false) {
    setAbierta(n);
    setNota("");
    setApartarAlAbrir(false);
    setDestino("");
    setConfirmando(false);
    const previo = leer(`testigo-borrador-${n.id}`, null);
    const b = previo || { titulo: n.titulo, etiqueta: n.etiqueta || "", texto: textoPost(n) };
    setBorrador(b);
    setVista({ titulo: b.titulo, etiqueta: b.etiqueta, diseno: b.diseno });
    setEditando(editar);
    try { history.pushState({ testigo: "noticia" }, ""); } catch {}
  }
  function cerrar() {
    if (history.state?.testigo === "noticia") history.back();
    else setAbierta(null);
  }
  useEffect(() => {
    const alVolver = () => setAbierta(null);
    const conTecla = (e) => e.key === "Escape" && cerrar();
    window.addEventListener("popstate", alVolver);
    window.addEventListener("keydown", conTecla);
    return () => { window.removeEventListener("popstate", alVolver); window.removeEventListener("keydown", conTecla); };
  }, []);
  useEffect(() => {
    document.body.style.overflow = abierta ? "hidden" : "";
  }, [abierta]);

  const lista = useMemo(() => {
    if (seccion === "seleccion") return Object.values(seleccion).sort((a, b) => b.fecha - a.fecha);
    // Apartado con las noticias que publicaron Cerebros y City Reynosa (lo llena la tarea de la PC cada 2-3 h),
    // ya con texto propio y foto de un medio; tú escoges cuál publicar.
    if (seccion === "competencia") return (datos?.competencia || []).filter((n) => !eliminadas[n.id]).sort((a, b) => b.fecha - a.fecha);
    // Noticias que apartaste en la sala de juntas de la Oficina TESTIGO (las copia la tarea de la PC cada hora de 8 a 5).
    if (seccion === "junta") return (datos?.junta || []).filter((n) => !eliminadas[n.id]);
    return (datos?.noticias || []).filter((n) => !eliminadas[n.id] && (seccion === "todas" || n.seccion === seccion));
  }, [datos, seccion, seleccion, eliminadas]);

  // al abrir una noticia, prepara el texto final (redactado) y el titular final de la imagen (si no los has editado)
  useEffect(() => {
    if (!abierta || RESUMENES[abierta.id] !== undefined || abierta.texto) return; // las de Cerebros/City Reynosa ya traen texto
    const n = abierta;
    const antes = textoPost(n);
    setResumiendo(true);
    fetch("/api/preparar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ n }) })
      .then((r) => r.json())
      .then((j) => {
        if (j.foto) { FOTOS[n.id] = j.foto; setVista((v) => ({ ...v })); }
        if (!j.texto) return;
        RESUMENES[n.id] = j.texto;
        TITULOS[n.id] = j.titulo || n.titulo;
        tic((x) => x + 1);
        setBorrador((b) => {
          const nb = { ...b };
          if (b.texto === antes) nb.texto = j.texto; // si ya lo editaste no se toca
          if (b.titulo === n.titulo) nb.titulo = TITULOS[n.id];
          setVista({ titulo: nb.titulo, etiqueta: nb.etiqueta, diseno: nb.diseno });
          return nb;
        });
      })
      .catch(() => {})
      .finally(() => setResumiendo(false));
  }, [abierta]);

  // prepara la imagen (con los cambios del editor) en cuanto se abre o cambia, para compartirla sin esperas
  useEffect(() => {
    if (!abierta) { setArchivo(null); return; }
    let vigente = true;
    setArchivo(null);
    fetch(urlTarjeta(abierta, "", vista))
      .then((r) => r.blob())
      .then((b) => { if (vigente) setArchivo(new File([b], `testigo-${abierta.id}.jpg`, { type: "image/jpeg" })); })
      .catch(() => {});
    return () => { vigente = false; };
  }, [abierta, editando, vista]);

  // Compartir en Facebook sin cuenta de desarrollador: copia el texto y abre el menú de compartir del iPhone con la imagen
  async function compartir(texto) {
    if (!archivo) { setNota("Preparando la imagen, intenta de nuevo en un segundo…"); return; }
    // Facebook borra el texto que llega de otras apps (regla de Meta), así que el texto se deja copiado para pegarlo
    // todo sin "await" antes de compartir: el iPhone solo abre el menú si se hace en el mismo instante del toque
    let copiado = false;
    try {
      const t = document.createElement("textarea");
      t.value = texto; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, texto.length);
      copiado = document.execCommand("copy"); t.remove();
    } catch {}
    navigator.clipboard?.writeText(texto).then(() => { copiado = true; }).catch(() => {});
    if (!navigator.canShare?.({ files: [archivo] })) {
      setNota("Este navegador no puede compartir imágenes. Usa Guardar imagen y Copiar texto.");
      return;
    }
    try {
      await navigator.share({ files: [archivo], text: texto, title: "TESTIGO" });
      const p = { ...publicadas, [abierta.id]: publicadas[abierta.id] || "compartida" };
      setPublicadas(p);
      guardar("testigo-publicadas", p);
      setNota(copiado
        ? "Listo. El texto ya va copiado: en Facebook toca donde se escribe la publicación → Pegar."
        : "Listo. Facebook no deja pasar el texto: toca Copiar texto y pégalo en la publicación.");
    } catch (e) {
      if (e?.name !== "AbortError") setNota("No se pudo abrir el menú de compartir. Usa Guardar imagen y Copiar texto.");
    }
  }

  // Las noticias que TÚ escoges se publican desde tus apps (gratis, sin gastar Make; Make solo hace las 15 automáticas):
  // Se publica desde la app de Facebook (Business Suite se quitó el 19-nov: no funcionó en el iPhone del usuario).
  async function apartar(a_donde) {
    if (!abierta) return;
    setDestino(a_donde);
    if (!archivo) { setNota("Preparando la imagen… tócalo otra vez en un segundo."); return; }
    const texto = borrador.texto;
    // todo sin "await" antes de compartir: el iPhone solo abre el menú si se hace en el mismo instante del toque
    let copiado = false;
    try {
      const t = document.createElement("textarea");
      t.value = texto; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, texto.length);
      copiado = document.execCommand("copy"); t.remove();
    } catch {}
    navigator.clipboard?.writeText(texto).then(() => { copiado = true; }).catch(() => {});
    if (!navigator.canShare?.({ files: [archivo] })) {
      setNota("Este navegador no puede mandar la imagen a otra app. Usa Guardar imagen y Copiar texto (en Más opciones).");
      return;
    }
    try {
      // SOLO la imagen: el iPhone solo muestra las apps que aceptan exactamente lo que se manda; con imagen+texto
      // Meta Business Suite no aparecía en el menú (19-nov). El texto va copiado para pegarlo.
      await navigator.share({ files: [archivo] });
      const a = { ...apartadas, [abierta.id]: Date.now() };
      setApartadas(a);
      guardar("testigo-apartadas", a);
      const app = "Facebook";
      const fin = "y toca Publicar.";
      setNota(copiado
        ? `✅ En ${app}: toca donde se escribe → Pegar (el texto ya va copiado) ${fin}`
        : `✅ Lista. Toca "Copiar texto otra vez" y pégalo en ${app} ${fin}`);
    } catch (e) {
      if (e?.name !== "AbortError") setNota("No se pudo abrir el menú. Usa Guardar imagen y Copiar texto (en Más opciones).");
    }
  }
  // Publicar desde la web SIEMPRE por Facebook (sin Make). Celular: menú de compartir → app de Facebook.
  // PC: descarga la imagen, copia el texto y abre la página TESTIGO en otra pestaña para crear la publicación.
  function publicarFB() {
    if (!abierta) return;
    if (esCel) return apartar("facebook");
    let copiado = false;
    try {
      const t = document.createElement("textarea");
      t.value = borrador.texto; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); copiado = document.execCommand("copy"); t.remove();
    } catch {}
    navigator.clipboard?.writeText(borrador.texto).catch(() => {});
    guardarImagen();
    window.open("https://www.facebook.com/profile.php?id=61595979551841", "_blank", "noopener");
    const a = { ...apartadas, [abierta.id]: Date.now() };
    setApartadas(a);
    guardar("testigo-apartadas", a);
    setNota(`✅ Se descargó la imagen${copiado ? " y el texto ya va copiado" : ""}. En Facebook (como TESTIGO): Crear publicación → Foto → elige la imagen descargada → Pegar → Publicar.`);
  }
  // Desde la lista: abre la noticia (prepara imagen y texto) y avisa que toque Apartar cuando esté lista.
  function apartarDesdeTarjeta(n) {
    abrir(n);
    setApartarAlAbrir(true);
  }

  function alternarSeleccion(n) {
    const s = { ...seleccion };
    if (s[n.id]) delete s[n.id];
    else s[n.id] = n;
    setSeleccion(s);
    guardar("testigo-seleccion", s);
  }
  function cambiarBorrador(campo, valor) {
    const b = { ...borrador, [campo]: valor };
    setBorrador(b);
    guardar(`testigo-borrador-${abierta.id}`, b);
  }
  async function guardarImagen() {
    // descarga la imagen con los cambios del editor
    const a = document.createElement("a");
    a.href = urlTarjeta(abierta, "&dl=1", vista);
    a.download = `testigo-${abierta.id}.jpg`;
    a.click();
  }
  async function publicar() {
    if (!clave) { setNota("Escribe tu contraseña de publicación."); return; }
    setPublicando(true);
    setNota("Publicando en tu página de Facebook…");
    try {
      const r = await fetch("/api/publicar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ clave, texto: borrador.texto, imagen: urlTarjeta(abierta, "", { titulo: borrador.titulo, etiqueta: borrador.etiqueta }) }),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "No se pudo publicar.");
      guardar("testigo-clave", clave);
      const p = { ...publicadas, [abierta.id]: j.enlace };
      setPublicadas(p);
      guardar("testigo-publicadas", p);
      setNota("¡Publicada en Facebook!");
    } catch (e) {
      setNota(e.message);
    } finally {
      setPublicando(false);
      setConfirmando(false);
    }
  }
  const nuevas = useMemo(() => lista.filter((n) => !vistos.has(n.id)).length, [lista, vistos]);

  // Publicar directo en la página TESTIGO (vía Make), sin abrir ninguna ventana
  async function publicarYa() {
    if (!abierta || enviando) return;
    if (!directoListo) { setNota("Falta conectar la publicación directa (Make)."); return; }
    setEnviando(true);
    setNota("Publicando en TESTIGO…");
    try {
      const r = await fetch("/api/publicar-ya", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ n: abierta, titulo: vista.titulo || borrador.titulo, etiqueta: vista.etiqueta ?? borrador.etiqueta, diseno: vista.diseno ?? borrador.diseno, texto: borrador.texto }),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "falló");
      const p = { ...publicadas, [abierta.id]: true };
      setPublicadas(p);
      guardar("testigo-publicadas", p);
      setNota("✅ Enviada: aparece en tu página TESTIGO en unos segundos.");
    } catch (e) {
      setNota(`No se pudo publicar: ${e.message}`);
    } finally {
      setEnviando(false);
    }
  }
  // Publicar directo desde la tarjeta de la lista: prepara el texto final (o usa tu borrador guardado) y lo manda.
  async function publicarDesdeTarjeta(n) {
    if (enTarjeta[n.id] === "enviando") return;
    if (!directoListo) { setEnTarjeta((e) => ({ ...e, [n.id]: "Falta conectar la publicación directa." })); return; }
    setEnTarjeta((e) => ({ ...e, [n.id]: "enviando" }));
    try {
      let b = leer(`testigo-borrador-${n.id}`, null);
      if ((!b || !b.texto) && n.texto) b = { titulo: n.titulo, etiqueta: "", texto: n.texto };
      if (!b || !b.texto || b.texto === `${n.titulo}.`) {
        const r = await fetch("/api/preparar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ n }) });
        const j = await r.json();
        if (!j.texto) throw new Error("no se pudo preparar el texto");
        RESUMENES[n.id] = j.texto;
        b = { titulo: j.titulo || n.titulo, etiqueta: n.etiqueta || "", texto: j.texto };
      }
      const r = await fetch("/api/publicar-ya", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ n, titulo: b.titulo, etiqueta: b.etiqueta, diseno: b.diseno, texto: b.texto }),
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "falló");
      const p = { ...publicadas, [n.id]: true };
      setPublicadas(p);
      guardar("testigo-publicadas", p);
      setEnTarjeta((e) => { const c = { ...e }; delete c[n.id]; return c; });
    } catch (e) {
      setEnTarjeta((x) => ({ ...x, [n.id]: `No se pudo: ${e.message}` }));
    }
  }

  // Cambia la tarjeta a otro de los 15 diseños (al azar, distinto al actual) y lo guarda para publicar con ese.
  function otroDiseno() {
    if (!abierta) return;
    const actual = vista.diseno ?? 15;
    let d = Math.floor(Math.random() * NDISENOS);
    if (d === actual) d = (d + 1 + Math.floor(Math.random() * (NDISENOS - 1))) % NDISENOS;
    const nv = { ...vista, diseno: d };
    setVista(nv);
    const nb = { ...borrador, diseno: d };
    setBorrador(nb);
    guardar(`testigo-borrador-${abierta.id}`, nb);
    setNota(d === 15 ? "Diseño limpio (solo foto). ¿Otro? Toca otra vez \"🎨 Otro diseño\"." : `Diseño con titular ${d + 1} de 15. Para volver al limpio (solo foto) toca otra vez "🎨 Otro diseño".`);
  }

  function eliminar(n) {
    const e = { ...eliminadas, [n.id]: true };
    setEliminadas(e);
    guardar("testigo-eliminadas", e);
    if (abierta?.id === n.id) cerrar();
  }

  function marcarVistas() {
    const s = new Set(vistos);
    (datos?.noticias || []).forEach((n) => s.add(n.id));
    setVistos(s);
    guardarVistos(s);
  }
  async function copiar(n) {
    try { await navigator.clipboard.writeText(abierta?.id === n.id ? borrador.texto : textoPost(n)); setNota("Texto copiado."); }
    catch { setNota("No se pudo copiar: mantén presionado el texto."); }
  }

  return (
    <main>
      <style>{CSS}</style>
      <header>
        <div className="marca">
          <img src="/icono.png" alt="" />
          <div>
            <h1>TESTIGO</h1>
            <p>Noticias de hoy · {new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Mexico_City" })}</p>
          </div>
        </div>
        <div className="estado">
          <span>{datos ? `Actualizado ${hace(datos.actualizado)} · ${datos.noticias.length} noticias` : "Cargando…"}</span>
          <button className="primario" onClick={() => cargar(true)} disabled={cargando}>{cargando ? "Buscando…" : "Actualizar ahora"}</button>
        </div>
      </header>

      <nav>
        {SECCIONES.map((s) => (
          <button key={s.id} className={`chip ${seccion === s.id ? "activo" : ""}`} onClick={() => setSeccion(s.id)}>
            {s.color && <i style={{ background: s.color }} />}
            {s.nombre}
          </button>
        ))}
      </nav>

      {nuevas > 0 && (
        <div className="aviso">
          <span>{nuevas} noticias nuevas desde tu última visita</span>
          <button onClick={marcarVistas}>Marcar como vistas</button>
        </div>
      )}

      <section className="grid">
        {lista.map((n) => (
          <div key={n.id} className="tarjeta">
            <button className="img" onClick={() => abrir(n)}>
              <img src={urlTarjeta(n, "&w=540")} alt={n.titulo} loading="lazy" />
              {publicadas[n.id] ? <b className="nuevo pub">PUBLICADA</b> : apartadas[n.id] ? <b className="nuevo apt">APARTADA</b> : !vistos.has(n.id) && <b className="nuevo">NUEVO</b>}
              {n.idioma === "en" && <b className="en">EN</b>}
              {fotoVieja(n.imagen) && <b className="vieja">FOTO VIEJA</b>}
            </button>
            <div className="meta">
              <span>{n.origen ? `${n.origen} · ` : ""}{n.fuente} · {hace(n.fecha)}</span>
              {n.pedido && <span className="pedido-junta">🗂 La apartaste en la junta · {n.pedido.responsable}{n.pedido.cuando ? ` · ${n.pedido.cuando}` : ""}{n.pedido.estado === "publicar" ? " · publicar de 8 a 5" : ""}</span>}
            </div>
            <div className="acciones">
              <button className="mini-apartar" onClick={() => apartarDesdeTarjeta(n)}>{apartadas[n.id] ? "✓ Publicada" : "Publicar"}</button>
              <button className="mini-eliminar" aria-label="Eliminar" disabled={enTarjeta[n.id] === "enviando"} onClick={() => eliminar(n)}>Eliminar</button>
            </div>
            {enTarjeta[n.id] && enTarjeta[n.id] !== "enviando" && <p className="aviso-mini">{enTarjeta[n.id]}</p>}
          </div>
        ))}
        {datos && lista.length === 0 && seccion === "competencia" && <p className="vacio">Aún no hay noticias de Cerebros o City Reynosa. Se llenan solas cada 2-3 horas (8:40, 11:40, 1:40, 4:40, 6:40 y 9:40) mientras la PC esté prendida.</p>}
        {datos && seccion === "junta" && (datos.juntaSinNota || []).length > 0 && (
          <div className="vacio junta-sin">
            <b>Pedidos de la junta que todavía no tienen noticia de hoy:</b>
            <ul>{datos.juntaSinNota.map((p, i) => <li key={i}>{p.tema} · {p.responsable}{p.cuando ? ` · ${p.cuando}` : ""}</li>)}</ul>
            <span>Aparecen aquí solos cuando salga una noticia que coincida.</span>
          </div>
        )}
        {datos && lista.length === 0 && seccion === "junta" && !(datos.juntaSinNota || []).length && <p className="vacio">Aún no has apartado noticias en la sala de juntas de la oficina. Las que apartes ahí aparecen aquí (se copian cada hora de 8 am a 5 pm mientras la PC esté prendida).</p>}
        {datos && lista.length === 0 && seccion !== "competencia" && seccion !== "junta" &&<p className="vacio">Todavía no hay noticias de hoy en esta sección. La lista empieza de cero cada día a las 00:00.</p>}
      </section>

      {abierta && (
        <div className="fondo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
          <div className="hoja">
            <div className="top">
              <strong>{abierta.origen ? `Lo publicó ${abierta.origen} · foto y datos: ` : ""}{abierta.fuente} · {hace(abierta.fecha)}</strong>
            </div>
            <img src={urlTarjeta(abierta, "&w=1080", vista)} alt={abierta.titulo} />
            {FOTOS[abierta.id]?.ninguna && <p className="aviso-mini">⚠️ No encontré una foto reciente del hecho ({FOTOS[abierta.id].motivo}). No se puede publicar así: mejor elimínala.</p>}
            {FOTOS[abierta.id]?.imagen && <p className="nota">📷 Foto revisada: {FOTOS[abierta.id].fuente} · {FOTOS[abierta.id].motivo}</p>}
            {!FOTOS[abierta.id] && fotoVieja(abierta.imagen) && <p className="aviso-mini">⚠️ Esta foto parece de archivo (subida hace más de 6 meses). Mejor no publicarla así.</p>}
            {!editando ? (
              <>
                <label htmlFor="txt-final">Texto que se publicará {resumiendo ? "· redactando…" : "· puedes corregirlo"}</label>
                <textarea id="txt-final" value={borrador.texto} onChange={(e) => cambiarBorrador("texto", e.target.value)} />
                {publicadas[abierta.id] && <p className="ok">Ya la publicaste en TESTIGO.</p>}
                {!esCel && <button className="otro-diseno" disabled={enviando} onClick={otroDiseno}>🎨 Otro diseño</button>}
                {/* Publicar = SIEMPRE por la app/página de Facebook (pedido del usuario 19-nov): nunca por Make desde la web; Make solo hace las 15 automáticas. */}
                <div className="decidir">
                  <button className="publicar-ya" disabled={!archivo || resumiendo} onClick={publicarFB}>
                    {!archivo || resumiendo ? "Preparando…" : apartadas[abierta.id] ? "✓ Publicar otra vez" : "Publicar"}
                  </button>
                  <button className="eliminar" onClick={() => eliminar(abierta)}>Eliminar</button>
                </div>
                <p className="nota">{nota}</p>
                {!esCel && (
                  <details className="mas">
                    <summary>Más opciones</summary>
                    <div className="fila">
                      <button onClick={() => setEditando(true)}>✏️ Editar titular / etiqueta</button>
                      <button onClick={guardarImagen}>Guardar imagen</button>
                      <button onClick={() => copiar(abierta)}>Copiar texto</button>
                      <a href="https://www.facebook.com/profile.php?id=61595979551841" target="_blank" rel="noopener">Abrir página TESTIGO</a>
                      <a href={abierta.link} target="_blank" rel="noopener">Ver nota original</a>
                    </div>
                  </details>
                )}
              </>
            ) : (
              <div className="editor">
                <label htmlFor="ed-titulo">Titular de la imagen</label>
                <textarea id="ed-titulo" className="corto" value={borrador.titulo} onChange={(e) => cambiarBorrador("titulo", e.target.value)} />
                <label>Etiqueta de la imagen</label>
                <div className="fila">
                  {ETIQUETAS.map((et) => (
                    <button key={et || "ninguna"} className={borrador.etiqueta === et ? "et activo" : "et"} onClick={() => cambiarBorrador("etiqueta", et)}>
                      {et || "Sin etiqueta"}
                    </button>
                  ))}
                </div>
                <button onClick={() => setVista({ titulo: borrador.titulo, etiqueta: borrador.etiqueta, diseno: borrador.diseno })}>↻ Ver cómo queda la imagen</button>
                <label htmlFor="ed-texto">Texto para Facebook</label>
                <textarea id="ed-texto" value={borrador.texto} onChange={(e) => cambiarBorrador("texto", e.target.value)} />
                <div className="fila">
                  <button onClick={guardarImagen}>Guardar imagen</button>
                  <button onClick={async () => { try { await navigator.clipboard.writeText(borrador.texto); setNota("Texto copiado."); } catch { setNota("No se pudo copiar."); } }}>Copiar texto</button>
                  <button onClick={() => { const b = { titulo: abierta.titulo, etiqueta: abierta.etiqueta || "", texto: textoPost(abierta) }; setBorrador(b); setVista(b); guardar(`testigo-borrador-${abierta.id}`, b); }}>Deshacer cambios</button>
                </div>
                <div className="publicar">
                  <button className="primario grande" onClick={() => compartir(borrador.texto)}>
                    {archivo ? "Compartir en Facebook (imagen + texto)" : "Preparando imagen…"}
                  </button>
                  <p className="nota">Se copia tu texto y se abre el menú para compartir con la imagen. Elige Facebook y tu página TESTIGO; Facebook no deja que otras apps escriban el texto, así que toca donde se escribe y Pegar. Si cambiaste el titular o la etiqueta, toca antes "↻ Ver cómo queda la imagen".</p>
                </div>
                {fbListo ? (
                  <div className="publicar">
                    {publicadas[abierta.id] && <p className="ok">Ya la publicaste: <a href={publicadas[abierta.id]} target="_blank" rel="noopener">ver en Facebook</a></p>}
                    {!leer("testigo-clave", "") && (
                      <input type="password" placeholder="Contraseña de publicación" value={clave} onChange={(e) => setClave(e.target.value)} />
                    )}
                    {!confirmando ? (
                      <button className="primario grande" disabled={publicando} onClick={() => setConfirmando(true)}>Publicar en Facebook</button>
                    ) : (
                      <div className="confirmar">
                        <span>¿Publicar ahora en tu página TESTIGO?</span>
                        <button className="primario" disabled={publicando} onClick={publicar}>{publicando ? "Publicando…" : "Sí, publicar"}</button>
                        <button onClick={() => setConfirmando(false)}>Cancelar</button>
                      </div>
                    )}
                  </div>
                ) : null}
                <p className="nota">{nota}</p>
              </div>
            )}
          </div>
          <button className="cerrar-fijo" onClick={cerrar} aria-label="Cerrar noticia">✕ Cerrar</button>
        </div>
      )}
    </main>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600;700&display=swap');
:root {
  --bg:#09090f; --panel:rgba(255,255,255,.055); --panel2:rgba(255,255,255,.09); --linea:rgba(255,255,255,.11);
  --txt:#f5f5fa; --gris:#a3a3b5; --violeta:#8b5cf6; --rosa:#ec4899; --naranja:#fb923c; --verde:#22c55e; --rojo:#f43f5e;
  --grad:linear-gradient(120deg,#8b5cf6 0%,#ec4899 55%,#fb923c 100%);
  --sombra:0 10px 30px rgba(0,0,0,.45);
}
* { box-sizing:border-box; -webkit-tap-highlight-color:transparent }
html { color-scheme:dark }
body {
  margin:0; color:var(--txt); font-family:Inter, system-ui, sans-serif; min-height:100vh;
  background:
    radial-gradient(900px 500px at 10% -10%, rgba(139,92,246,.28), transparent 60%),
    radial-gradient(700px 400px at 100% 0%, rgba(236,72,153,.18), transparent 60%),
    radial-gradient(800px 500px at 50% 110%, rgba(251,146,60,.12), transparent 60%),
    var(--bg);
  background-attachment:fixed;
}
main { max-width:1200px; margin:0 auto; padding:max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) 70px max(16px, env(safe-area-inset-left)) }
header { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:16px; padding:10px 0 18px }
.marca { display:flex; align-items:center; gap:14px }
.marca img { width:58px; height:58px; border-radius:18px; box-shadow:0 0 0 2px rgba(255,255,255,.08), 0 8px 24px rgba(139,92,246,.45) }
h1 { font-family:'Bricolage Grotesque', Inter, sans-serif; font-weight:800; font-size:40px; letter-spacing:-.02em; margin:0; line-height:1;
  background:var(--grad); -webkit-background-clip:text; background-clip:text; color:transparent }
.marca p { margin:5px 0 0; color:var(--gris); font-size:14px; text-transform:capitalize }
.estado { display:flex; align-items:center; gap:12px; flex-wrap:wrap; color:var(--gris); font-size:13px }
button, a { font:inherit }
.primario, .fila button, .fila a, .hoja .top button, .aviso button {
  appearance:none; border:1px solid var(--linea); background:var(--panel); color:var(--txt); padding:10px 16px; border-radius:14px;
  font-weight:600; cursor:pointer; text-decoration:none; font-size:14px; backdrop-filter:blur(10px); transition:transform .15s, background .15s }
.fila button:active, .fila a:active, .primario:active { transform:scale(.97) }
.primario { background:var(--grad); color:#fff; border:0; box-shadow:0 6px 20px rgba(236,72,153,.35) }
.primario:disabled { opacity:.6 }
nav { position:sticky; top:0; z-index:5; display:flex; gap:8px; overflow-x:auto; padding:12px 2px; margin:0 -2px; scrollbar-width:none;
  background:linear-gradient(var(--bg) 70%, transparent) }
nav::-webkit-scrollbar { display:none }
.chip { flex:none; display:flex; align-items:center; gap:7px; border:1px solid var(--linea); background:var(--panel); color:var(--txt);
  padding:9px 16px; border-radius:999px; font-size:14px; font-weight:600; cursor:pointer; backdrop-filter:blur(10px); transition:all .15s }
.chip i { width:9px; height:9px; border-radius:50%; box-shadow:0 0 10px currentColor }
.chip.activo { background:var(--grad); border-color:transparent; color:#fff; box-shadow:0 6px 18px rgba(139,92,246,.4) }
.aviso { display:flex; justify-content:space-between; align-items:center; gap:10px; background:linear-gradient(120deg, rgba(139,92,246,.18), rgba(236,72,153,.14));
  border:1px solid rgba(236,72,153,.35); color:#fde7f3; padding:12px 16px; border-radius:16px; margin:4px 0 16px; font-size:14px; flex-wrap:wrap }
.grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(160px, 1fr)); gap:16px }
@media (min-width:700px) { .grid { grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:20px } }
.tarjeta { display:grid; gap:8px; min-width:0; padding:8px; border-radius:22px; background:var(--panel); border:1px solid var(--linea);
  backdrop-filter:blur(12px); transition:transform .2s, box-shadow .2s }
.tarjeta:hover { transform:translateY(-3px); box-shadow:var(--sombra) }
.img { appearance:none; border:0; padding:0; cursor:pointer; width:100%; position:relative; aspect-ratio:4/5; border-radius:16px; overflow:hidden; background:#15151d }
.img img { width:100%; height:100%; object-fit:cover; display:block; transition:transform .4s }
.tarjeta:hover .img img { transform:scale(1.03) }
.acciones { display:flex; gap:6px }
.sel, .et { appearance:none; flex:1; border:1px solid var(--linea); background:var(--panel2); color:var(--txt); font:600 12px Inter, sans-serif;
  padding:9px 6px; border-radius:12px; cursor:pointer }
.sel.activo, .et.activo { background:var(--grad); color:#fff; border-color:transparent }
.et { flex:none; padding:8px 12px; font-size:13px }
.nuevo, .en { position:absolute; top:10px; font-size:11px; font-weight:700; padding:4px 9px; border-radius:999px; letter-spacing:.03em }
.nuevo { left:10px; background:var(--grad); color:#fff; box-shadow:0 4px 12px rgba(236,72,153,.5) }
.nuevo.pub { background:var(--verde); box-shadow:0 4px 12px rgba(34,197,94,.45) }
.vieja { position:absolute; bottom:10px; left:10px; font-size:11px; font-weight:700; padding:4px 9px; border-radius:999px; background:#f59e0b; color:#1a1000 }
.en { right:10px; background:rgba(15,15,25,.75); color:#fff; backdrop-filter:blur(6px) }
.n { opacity:.75 }
.meta { display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; font-size:12px; color:var(--gris); padding:0 4px }
.vacio { color:var(--gris) }
.editor { display:grid; gap:10px }
.editor > button, .publicar button, .confirmar button { appearance:none; border:1px solid var(--linea); background:var(--panel2); color:var(--txt);
  padding:11px 14px; border-radius:14px; font-weight:600; cursor:pointer; font-size:14px }
textarea.corto { min-height:80px }
.publicar { display:grid; gap:10px; padding-top:10px; border-top:1px solid var(--linea) }
.publicar input { background:rgba(0,0,0,.35); color:var(--txt); border:1px solid var(--linea); border-radius:12px; padding:11px; font:15px Inter, sans-serif }
.primario.grande { padding:15px; font-size:16px }
.confirmar { display:flex; flex-wrap:wrap; gap:8px; align-items:center; background:rgba(139,92,246,.15); border:1px solid rgba(139,92,246,.4); padding:10px; border-radius:14px; font-weight:700 }
.ok { margin:0; color:#4ade80; font-size:14px; font-weight:600 }
.ok a { color:#4ade80 }
.fondo { position:fixed; inset:0; background:rgba(5,5,10,.72); backdrop-filter:blur(14px); z-index:20; display:flex; align-items:flex-start; justify-content:center;
  overflow-y:auto; padding:calc(env(safe-area-inset-top) + 64px) 16px calc(env(safe-area-inset-bottom) + 40px); animation:aparece .2s ease-out }
@keyframes aparece { from { opacity:0 } to { opacity:1 } }
.hoja { background:linear-gradient(180deg, rgba(30,27,46,.96), rgba(16,16,24,.98)); width:100%; max-width:560px; border-radius:28px; padding:16px;
  display:grid; gap:14px; border:1px solid var(--linea); box-shadow:0 30px 80px rgba(0,0,0,.6); animation:sube .25s cubic-bezier(.2,.9,.3,1.2) }
@keyframes sube { from { transform:translateY(24px); opacity:.4 } to { transform:none; opacity:1 } }
.hoja .top { display:flex; justify-content:space-between; align-items:center; gap:10px; font-size:14px; color:var(--gris) }
.hoja > img { width:100%; border-radius:20px; box-shadow:var(--sombra) }
.fila { display:flex; flex-wrap:wrap; gap:8px }
.nota { margin:0; color:var(--gris); font-size:13px; min-height:1em }
label { font-size:12px; color:var(--gris); text-transform:uppercase; letter-spacing:.08em; font-weight:700 }
textarea { width:100%; min-height:150px; background:rgba(0,0,0,.35); color:var(--txt); border:1px solid var(--linea); border-radius:16px; padding:12px 14px;
  font:15px/1.5 Inter, sans-serif; resize:vertical }
textarea:focus { outline:none; border-color:rgba(236,72,153,.6); box-shadow:0 0 0 4px rgba(236,72,153,.15) }
.otro-diseno { appearance:none; width:100%; border:1px dashed rgba(236,72,153,.55); background:rgba(139,92,246,.12); color:#f5d0fe;
  border-radius:16px; padding:13px; font:700 16px 'Bricolage Grotesque', Inter, sans-serif; cursor:pointer; transition:transform .12s }
.otro-diseno:active { transform:scale(.98) }
.decidir { display:grid; grid-template-columns:2fr 1fr; gap:10px }
.decidir button { appearance:none; border:0; border-radius:18px; padding:17px 12px; font:800 18px 'Bricolage Grotesque', Inter, sans-serif; cursor:pointer;
  letter-spacing:.01em; transition:transform .12s, filter .12s }
.decidir button:active { transform:scale(.97) }
.decidir button:disabled { opacity:.55; cursor:default }
.publicar-ya { background:linear-gradient(120deg,#22c55e,#14b8a6); color:#03140a; box-shadow:0 10px 26px rgba(34,197,94,.35) }
.eliminar { background:rgba(244,63,94,.12); color:#fda4af; border:1px solid rgba(244,63,94,.45) !important }
details.mas { border:1px solid var(--linea); border-radius:16px; padding:10px 12px; background:var(--panel) }
details.mas summary { cursor:pointer; color:var(--gris); font-weight:600; font-size:14px; list-style:none }
details.mas summary::before { content:"＋ " }
details.mas[open] summary::before { content:"－ " }
details.mas .fila { margin-top:10px }
.cerrar-fijo { position:fixed; top:calc(env(safe-area-inset-top) + 12px); right:max(12px, env(safe-area-inset-right)); z-index:30; appearance:none;
  border:1px solid var(--linea); background:rgba(20,20,30,.85); backdrop-filter:blur(14px); color:#fff; font-weight:700; font-size:15px;
  padding:10px 16px; border-radius:999px; box-shadow:0 8px 24px rgba(0,0,0,.5); cursor:pointer }
.apartar { appearance:none; width:100%; border:0; border-radius:18px; padding:17px 12px; font:800 18px 'Bricolage Grotesque', Inter, sans-serif; cursor:pointer;
  background:linear-gradient(120deg,#1877f2,#0a5bd3); color:#fff; box-shadow:0 10px 26px rgba(24,119,242,.35) }
.apartar:disabled { opacity:.6 }
.apartar:active { transform:scale(.98) }
.nuevo.apt { background:#1877f2; box-shadow:0 4px 12px rgba(24,119,242,.5) }
.opciones-apartar { display:grid; gap:10px; padding:12px; border-radius:18px; background:rgba(24,119,242,.1); border:1px solid rgba(24,119,242,.4) }
.op-fb, .op-prog { appearance:none; border:0; border-radius:14px; padding:15px 12px; font:800 16px 'Bricolage Grotesque', Inter, sans-serif; cursor:pointer; color:#fff }
.op-fb { background:#1877f2 }
.op-prog { background:linear-gradient(120deg,#7c3aed,#2563eb) }
.op-fb:disabled, .op-prog:disabled { opacity:.55 }
.eliminar.solo { appearance:none; width:100%; border-radius:16px; padding:13px; font:700 15px Inter, sans-serif; cursor:pointer }
.mini-apartar { appearance:none; flex:1.2; border:0; border-radius:12px; padding:10px 4px; font:700 12px Inter, sans-serif; cursor:pointer; background:#1877f2; color:#fff }
.mini-publicar, .mini-eliminar { appearance:none; flex:1; border:0; border-radius:12px; padding:10px 6px; font:700 13px Inter, sans-serif; cursor:pointer; transition:transform .12s }
.mini-publicar:active, .mini-eliminar:active { transform:scale(.96) }
.mini-publicar { background:linear-gradient(120deg,#22c55e,#14b8a6); color:#03140a }
.mini-publicar:disabled { background:rgba(34,197,94,.18); color:#86efac; cursor:default }
.mini-eliminar { flex:.8; background:rgba(244,63,94,.12); color:#fda4af; border:1px solid rgba(244,63,94,.4) }
.aviso-mini { margin:0; padding:0 4px; color:#fda4af; font-size:12px }
.pedido-junta { flex-basis:100%; color:#cbd5e1; font-weight:600 }
.junta-sin { grid-column:1/-1; background:rgba(93,107,122,.18); border-radius:12px; padding:12px 14px; line-height:1.5 }
.junta-sin ul { margin:6px 0; padding-left:18px }
`;
