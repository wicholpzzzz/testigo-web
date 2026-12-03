// Diseños "de tendencia" (estilo Canva: stickers, marcador, cinta, cómic, neón…) para /api/tarjeta.
// Todos llevan la foto real a todo el recuadro; los stickers son SVG propios (lib/stickers.js) y emojis Twemoji.
// Reglas del usuario: logo en UNA esquina, sin fuente/créditos/hora, etiqueta solo URGENTE / DE ÚLTIMA HORA / DE REVISARSE.
import { Fragment } from "react";
import * as ST from "./stickers";

// En satori un bloque absoluto con left+right no se estira: se le da ancho explícito.
const ANCHO = 1080, ALTO = 1350;
const abs = (x) => {
  const st = { position: "absolute", display: "flex", ...x };
  if (st.left != null && st.right != null && st.width == null) { st.width = ANCHO - st.left - st.right; delete st.right; }
  if (st.top != null && st.bottom != null && st.height == null) { st.height = ALTO - st.top - st.bottom; delete st.bottom; }
  return st;
};

function emojiDe(letrero, seccion, rec) {
  const e = rec.emojis;
  if (letrero === "URGENTE") return e.sirena;
  if (letrero === "DE ÚLTIMA HORA") return e.rayo;
  if (letrero === "DE REVISARSE") return e.ojos;
  return { reynosa: e.mx, mexico: e.mx, eeuu: e.us, deportes: e.balon, hollywood: e.cine, pop: e.control, ciencia: e.ciencia, mundo: e.mundo }[seccion] || e.megafono;
}

// Tamaño del titular según su largo (base = tamaño para titulares cortos).
const tamDe = (largo, base) => Math.round(base * (largo > 120 ? 0.66 : largo > 95 ? 0.75 : largo > 70 ? 0.86 : 1));

export function disenoTendencia(diseno, c) {
  const { W, H, titulo, largo, sec, pal, letrero, colorLetrero, semilla, rec, fotoBox, logo, sello } = c;
  const emoji = emojiDe(letrero, sec.id, rec);
  const foto = fotoBox({ top: 0, left: 0, width: W, height: H });
  const giro = ((semilla >> 3) % 2 ? 1 : -1) * (2 + (semilla % 3));
  // Los hijos van directo en el recuadro (no dentro de un fragmento): satori mide el fragmento con ancho 0 y lo
  // que se posiciona "desde la derecha" (sello TESTIGO, emojis) quedaba fuera de la imagen.
  const marco = (hijos) => (
    <div style={{ display: "flex", width: W, height: H, background: "#000" }}>
      {foto}
      {hijos?.type === Fragment ? hijos.props.children : hijos}
    </div>
  );
  const oscuro = (desde = 35, hasta = 0.9) => <div style={abs({ left: 0, top: 0, width: W, height: H, background: `linear-gradient(180deg, rgba(0,0,0,0) ${desde}%, rgba(0,0,0,${hasta}) 78%)` })} />;
  const seccion = (color = "#fff", fondo = sec.color) => (
    <div style={{ display: "flex", alignSelf: "flex-start", background: fondo, color, fontFamily: "Bebas", fontSize: 36, padding: "4px 18px", borderRadius: 6 }}>{sec.nombre.toUpperCase()}</div>
  );

  switch (diseno) {
    case 5: {
      // Tarjeta blanca redondeada tipo "post" con sticker de emoji encimado y subrayado de marcador.
      return marco(<>
        {oscuro(55, 0.5)}
        <div style={abs({ left: 50, right: 50, bottom: 60, flexDirection: "column", gap: 18, background: "#ffffff", borderRadius: 36, padding: "60px 50px 46px" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {seccion()}
            {letrero ? <div style={{ display: "flex", fontFamily: "Marker", fontSize: 34, color: colorLetrero === pal.acento ? "#e0004d" : colorLetrero }}>{letrero}</div> : null}
          </div>
          <div style={{ display: "flex", fontFamily: "Archivo", fontSize: tamDe(largo, 66), lineHeight: 1.08, color: "#111" }}>{titulo}</div>
          <img src={ST.subrayado(sec.color)} width={300} height={30} />
          <img src={emoji} width={150} height={150} style={abs({ right: 30, top: -95, transform: `rotate(${giro * 3}deg)` })} />
        </div>
        {logo}
      </>);
    }
    case 6: {
      // Cinta de precaución cruzada arriba + titular abajo.
      const texto = (letrero || sec.nombre.toUpperCase()) + "  •  ";
      return marco(<>
        {oscuro(40, 0.92)}
        <div style={abs({ left: -100, top: 170, width: W + 200, height: 96, background: "#ffd400", alignItems: "center", overflow: "hidden", transform: `rotate(${giro > 0 ? -6 : 6}deg)`, borderTop: "8px solid #111", borderBottom: "8px solid #111" })}>
          <div style={{ display: "flex", fontFamily: "Anton", fontSize: 52, color: "#111", whiteSpace: "nowrap" }}>{texto.repeat(8)}</div>
        </div>
        <div style={abs({ left: 70, right: 70, bottom: 80, flexDirection: "column", gap: 22 })}>
          <img src={emoji} width={110} height={110} />
          <div style={{ display: "flex", fontFamily: "Anton", fontSize: tamDe(largo, 98), lineHeight: 1.04, color: "#fff", textTransform: "uppercase" }}>{titulo}</div>
        </div>
        {sello({ bottom: 40, right: 50 }, 40)}
      </>);
    }
    case 7: {
      // Marcador: etiqueta escrita a mano con garabato y flecha hacia el titular.
      return marco(<>
        {oscuro(30, 0.94)}
        <div style={abs({ left: 70, top: 120, width: 520, height: 220, alignItems: "center", justifyContent: "center", transform: `rotate(${-giro}deg)` })}>
          <img src={ST.garabato("#ff2d55")} width={520} height={220} style={abs({ left: 0, top: 0 })} />
          <div style={{ display: "flex", fontFamily: "Marker", fontSize: 64, color: "#fff" }}>{letrero ? (letrero === "DE ÚLTIMA HORA" ? "¡ÚLTIMA HORA!" : `¡${letrero.replace("DE ", "")}!`) : "¡OJO!"}</div>
        </div>
        <img src={ST.flecha("#fff")} width={240} height={156} style={abs({ left: 120, top: 520, transform: "rotate(95deg)" })} />
        <div style={abs({ left: 70, right: 70, bottom: 80, flexDirection: "column", gap: 20 })}>
          {seccion()}
          <div style={{ display: "flex", fontFamily: "Anton", fontSize: tamDe(largo, 96), lineHeight: 1.04, color: "#fff", textTransform: "uppercase" }}>{titulo}</div>
        </div>
        {logo}
      </>);
    }
    case 8: {
      // Papel rasgado pegado con cinta.
      const alto = 560;
      return marco(<>
        <img src={ST.papelRasgado(W, alto, "#fbfaf4", semilla)} width={W} height={alto} style={abs({ left: 0, bottom: 0 })} />
        <img src={ST.cinta()} width={250} height={70} style={abs({ left: 60, top: H - alto - 20, transform: "rotate(-14deg)" })} />
        <img src={ST.cinta()} width={250} height={70} style={abs({ right: 60, top: H - alto - 14, transform: "rotate(11deg)" })} />
        <div style={abs({ left: 70, right: 70, bottom: 70, top: H - alto + 90, flexDirection: "column", justifyContent: "center", gap: 20 })}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <img src={emoji} width={64} height={64} />
            <div style={{ display: "flex", fontFamily: "Marker", fontSize: 40, color: sec.color }}>{letrero || sec.nombre}</div>
          </div>
          <div style={{ display: "flex", fontFamily: "Archivo", fontSize: tamDe(largo, 64), lineHeight: 1.1, color: "#151515" }}>{titulo}</div>
        </div>
        {logo}
      </>);
    }
    case 9: {
      // Cómic: trama de puntos, estallido amarillo con la etiqueta, titular Bangers en caja.
      return marco(<>
        <img src={ST.semitono(W, H, "#000", 0.22)} width={W} height={H} style={abs({ left: 0, top: 0 })} />
        {oscuro(50, 0.6)}
        <div style={abs({ left: 30, top: 60, width: 380, height: 380, alignItems: "center", justifyContent: "center", transform: `rotate(${giro * 2}deg)` })}>
          <img src={ST.estallido("#ffd400", "#111")} width={380} height={380} style={abs({ left: 0, top: 0 })} />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 230, fontFamily: "Bangers", fontSize: letrero.length > 10 ? 50 : 66, lineHeight: 0.95, color: "#d0021b", textAlign: "center", justifyContent: "center" }}>{letrero || sec.nombre.toUpperCase()}</div>
        </div>
        <div style={abs({ left: 50, right: 50, bottom: 60, background: "#fff", border: "8px solid #111", padding: "28px 34px", transform: `rotate(${-giro / 2}deg)` })}>
          <div style={{ display: "flex", fontFamily: "Bangers", fontSize: tamDe(largo, 92), lineHeight: 1.02, color: "#111", letterSpacing: 1 }}>{titulo}</div>
        </div>
        {logo}
      </>);
    }
    case 10: {
      // Panel "glass" oscuro redondeado con borde claro y emoji grande saliendo de la esquina.
      return marco(<>
        {oscuro(45, 0.55)}
        <div style={abs({ left: 50, right: 50, bottom: 60, flexDirection: "column", gap: 20, background: "rgba(12,12,18,0.72)", border: "3px solid rgba(255,255,255,0.35)", borderRadius: 44, padding: "56px 50px 50px" })}>
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ display: "flex", border: `3px solid ${pal.acento}`, color: pal.acento, borderRadius: 40, fontFamily: "Bebas", fontSize: 34, padding: "4px 22px" }}>{sec.nombre.toUpperCase()}</div>
            {letrero ? <div style={{ display: "flex", background: colorLetrero, color: "#111", borderRadius: 40, fontFamily: "Bebas", fontSize: 34, padding: "4px 22px" }}>{letrero}</div> : null}
          </div>
          <div style={{ display: "flex", fontFamily: "Archivo", fontSize: tamDe(largo, 64), lineHeight: 1.1, color: "#fff" }}>{titulo}</div>
          <img src={emoji} width={170} height={170} style={abs({ right: 20, top: -110, transform: `rotate(${giro * 3}deg)` })} />
        </div>
        {logo}
      </>);
    }
    case 11: {
      // Tipografía mono gruesa con destellos y píldora de etiqueta.
      return marco(<>
        {oscuro(25, 0.95)}
        <img src={ST.destellos("#ffd400")} width={190} height={190} style={abs({ right: 60, top: 140 })} />
        <div style={abs({ left: 60, right: 60, bottom: 80, flexDirection: "column", gap: 26 })}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <img src={emoji} width={70} height={70} />
            <div style={{ display: "flex", background: "#fff", color: "#111", borderRadius: 50, fontFamily: "Rubik", fontSize: 26, padding: "10px 26px" }}>{letrero || sec.nombre.toUpperCase()}</div>
          </div>
          <div style={{ display: "flex", fontFamily: "Rubik", fontSize: tamDe(largo, 62), lineHeight: 1.12, color: "#fff", textTransform: "uppercase" }}>{titulo}</div>
        </div>
        {logo}
      </>);
    }
    case 12: {
      // Globo de diálogo con la etiqueta/emoji + titular con barra de acento.
      return marco(<>
        {oscuro(35, 0.92)}
        <div style={abs({ left: 50, top: 70, width: 470, height: 282, transform: `rotate(${-giro}deg)` })}>
          <img src={ST.globo("#fff")} width={470} height={282} style={abs({ left: 0, top: 0 })} />
          <div style={abs({ left: 0, top: 18, width: 470, height: 200, alignItems: "center", justifyContent: "center", gap: 14 })}>
            <img src={emoji} width={74} height={74} />
            <div style={{ display: "flex", fontFamily: "Anton", fontSize: (letrero || sec.nombre).length > 10 ? 44 : 58, color: "#111" }}>{(letrero || sec.nombre).toUpperCase()}</div>
          </div>
        </div>
        <div style={abs({ left: 70, right: 70, bottom: 80, borderLeft: `16px solid ${pal.acento}`, paddingLeft: 34 })}>
          <div style={{ display: "flex", fontFamily: "Anton", fontSize: tamDe(largo, 92), lineHeight: 1.05, color: "#fff", textTransform: "uppercase" }}>{titulo}</div>
        </div>
        {logo}
      </>);
    }
    case 13: {
      // Bloque de color con corte diagonal y emoji cruzando el borde.
      const alto = 600;
      return marco(<>
        <img src={ST.diagonal(W, alto, pal.acento)} width={W} height={alto} style={abs({ left: 0, bottom: 0 })} />
        <img src={emoji} width={140} height={140} style={abs({ right: 90, top: H - alto - 20, transform: `rotate(${giro * 3}deg)` })} />
        <div style={abs({ left: 70, right: 70, bottom: 80, top: H - alto + 170, flexDirection: "column", justifyContent: "center", gap: 18 })}>
          <div style={{ display: "flex", fontFamily: "Bebas", fontSize: 40, color: "#111", letterSpacing: 2 }}>{(letrero ? `${letrero}  ·  ` : "") + sec.nombre.toUpperCase()}</div>
          <div style={{ display: "flex", fontFamily: "Archivo", fontSize: tamDe(largo, 64), lineHeight: 1.08, color: "#111" }}>{titulo}</div>
        </div>
        {logo}
      </>);
    }
    default: {
      // Neón: titular con resplandor y etiqueta inclinada.
      const neon = ["#ff2bd6", "#00e5ff", "#7cff4f", "#ffd400"][semilla % 4];
      return marco(<>
        <div style={abs({ left: 0, top: 0, width: W, height: H, background: "linear-gradient(180deg, rgba(10,0,30,0.1) 20%, rgba(10,0,30,0.95) 75%)" })} />
        <div style={abs({ left: 70, right: 70, bottom: 90, flexDirection: "column", gap: 30 })}>
          <div style={{ display: "flex", alignSelf: "flex-start", border: `4px solid ${neon}`, color: neon, fontFamily: "Bebas", fontSize: 44, padding: "2px 24px", borderRadius: 12, transform: `rotate(${giro}deg)`, textShadow: `0 0 18px ${neon}` }}>{letrero || sec.nombre.toUpperCase()}</div>
          <div style={{ display: "flex", fontFamily: "Anton", fontSize: tamDe(largo, 96), lineHeight: 1.05, color: "#fff", textTransform: "uppercase", textShadow: `0 0 24px ${neon}, 0 0 6px ${neon}` }}>{titulo}</div>
        </div>
        <img src={emoji} width={120} height={120} style={abs({ left: 60, top: 60 })} />
        {logo}
      </>);
    }
  }
}
