// Noticias apartadas en la sala de juntas de la Oficina TESTIGO (artifact de claude.ai).
// La tarea de la PC "oficina-noticias-sala" copia los pedidos de la junta a lib/junta.json y redespliega.
// Aquí se juntan con las noticias del día: si el pedido trae enlace (se pidió desde "Noticias de TESTIGO") se usa esa
// noticia; si fue un pedido escrito a mano, se busca la noticia de hoy que más se parezca al tema.
import JUNTA from "./junta.json";

const VACIAS = new Set("para pero como esta este esto estos estas sobre desde hasta entre quiero nota notas noticia noticias hacer haga hagan publica publicar publiquen favor algo todo todos todas donde cuando porque tiene tienen hubo sera fueron luego despues antes ahora".split(" "));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, " ");
const palabras = (s) => [...new Set(norm(s).split(/\s+/).filter((w) => w.length >= 4 && !VACIAS.has(w)))];
const NOMBRES = { jim: "Jim", oscar: "Oscar", kevin: "Kevin", michael: "Michael", pam: "Pam", dwight: "Dwight", angela: "Angela", toby: "Toby", stanley: "Stanley", darryl: "Darryl" };

export function notasDeLaJunta(noticias) {
  const abiertos = (JUNTA.pedidos || []).filter((p) => p && (p.estado === "pendiente" || p.estado === "publicar"));
  const conNota = [];
  const sinNota = [];
  const usadas = new Set();
  for (const p of abiertos) {
    // 1) por enlace (también entre las otras fuentes del mismo grupo) 2) por titular idéntico 3) copia guardada 4) por palabras del tema
    let n = p.u ? noticias.find((x) => x.link === p.u || (x.alternas || []).some((a) => a === p.u || a?.link === p.u)) : null;
    if (!n) n = noticias.find((x) => norm(x.titulo).trim() === norm(p.tema).trim()) || null;
    // 3) la copia que se guardó cuando la apartaste (si ya salió de la lista de hoy)
    if (!n && p.nota && p.nota.titulo && p.nota.link) n = { idioma: "es", original: "es", medios: 1, ...p.nota, id: p.nota.id || `junta-${p.id}` };
    if (!n) {
      const claves = palabras(p.tema);
      // palabras completas, al menos la mitad del tema (mínimo 2): "Real Madrid" no debe caer en "Atlético de Madrid"
      const minimo = claves.length ? Math.max(Math.min(2, claves.length), Math.ceil(claves.length * 0.5)) : 0;
      let mejor = null, puntos = 0;
      for (const x of noticias) {
        const texto = new Set(norm(`${x.titulo} ${x.resumen || ""}`).split(/\s+/));
        // misma sección desempata (+0.5) pero nunca basta por sí sola
        const pts = claves.filter((w) => texto.has(w)).length + (p.seccion && p.seccion === x.seccion ? 0.5 : 0);
        if (pts > puntos) { mejor = x; puntos = pts; }
      }
      if (mejor && minimo > 0 && puntos >= minimo) n = mejor;
    }
    const pedido = { tema: p.tema, responsable: NOMBRES[p.resp] || "Jim", cuando: p.cuando || "", estado: p.estado, f: p.f || "" };
    if (n && !usadas.has(n.id)) {
      usadas.add(n.id);
      conNota.push({ ...n, origen: "Sala de juntas", pedido });
    } else if (!n) sinNota.push(pedido);
  }
  return { junta: conNota, juntaSinNota: sinNota, juntaActualizada: JUNTA.actualizado || null };
}
