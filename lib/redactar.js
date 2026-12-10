// Redacta el texto de la publicación CON PALABRAS PROPIAS a partir de la nota completa (no copia párrafos del medio)
// y responde la pregunta del titular si la hay.
// Orden: 1) Gemini de Google en su plan GRATIS (env GEMINI_API_KEY), 2) Claude por API (env ANTHROPIC_API_KEY,
// cobra del saldo) solo si todavía no hay clave de Gemini o si REDACTOR_RESPALDO=claude. Si nada responde,
// devuelve null y lib/resumen.js usa el texto corto (titular o cita breve), que no cuesta nada.
import Anthropic from "@anthropic-ai/sdk";
import { limpiarRedaccion } from "./limpiar";

const SISTEMA = `Eres redactor de TESTIGO, una página de noticias en Facebook para público mexicano. Escribes en español de México, claro y directo, estilo noticia breve.

Reglas:
- Usa SOLO datos que estén en la nota que te doy. No inventes cifras, nombres, fechas ni lugares.
- Escribe con tus propias palabras: no copies frases ni párrafos de la nota, salvo UNA cita textual breve (máximo 25 palabras) de una persona, entre comillas “ ” y diciendo quién la dijo, solo si la nota la trae y aporta. Si la cita está en otro idioma, tradúcela al español.
- Si el titular hace una pregunta (por ejemplo "¿Qué estados…?", "¿Cuándo…?", "¿Cuánto…?"), la respuesta concreta va primero, con los datos de la nota (los estados, la fecha, la cantidad). Si la nota trae una lista (estados, horarios, requisitos), inclúyela completa en una línea separada por comas.
- Nada de frases gancho: no escribas "aquí te decimos", "te contamos", "conoce", "entérate", "lee más", "haz clic", ni enlaces, ni hashtags, ni emojis.
- Entre 2 y 4 oraciones en 1 o 2 párrafos cortos, máximo 600 caracteres.
- Si la nota no trae la respuesta a la pregunta del titular, escribe exactamente SIN_RESPUESTA y nada más.
- Devuelve solo el texto final, sin títulos, sin comillas alrededor y sin notas tuyas (nada de conteos de caracteres ni borradores).`;

const limpiarClave = (k) => (k || "").replace(/\s+/g, "");
export let ultimoError = "";
export let ultimoProveedor = "";

const mensaje = (titulo, cuerpo) =>
  `Titular: ${titulo}\n(${/[¿?]/.test(titulo) ? "El titular SÍ hace una pregunta: respóndela con los datos de la nota." : "El titular NO hace ninguna pregunta: nunca respondas SIN_RESPUESTA, solo cuenta la noticia con tus palabras."})\n\nNota (texto extraído de la página; puede traer menús o basura, ignóralos):\n${cuerpo}`;

// --- Gemini (gratis) ---
// Modelos Flash vigentes (Google retiró 2.5 para cuentas nuevas). Flash-Lite primero: rápido y con más cupo gratis.
const MODELOS_GEMINI = [
  ["gemini-3.5-flash-lite", {}],
  ["gemini-3.5-flash", {}],
  ["gemini-flash-lite-latest", {}],
];
async function conGemini(titulo, cuerpo) {
  const clave = limpiarClave(process.env.GEMINI_API_KEY || process.env.GEMINI);
  const fallas = [];
  for (const [modelo, extra] of MODELOS_GEMINI) {
    const t0 = Date.now();
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": clave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SISTEMA }] },
          contents: [{ role: "user", parts: [{ text: mensaje(titulo, cuerpo) }] }],
          generationConfig: { maxOutputTokens: 1024, temperature: 0.4, ...extra },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) { fallas.push(`${modelo} ${r.status} ${(await r.text()).slice(0, 160)}`); continue; }
      const j = await r.json();
      const texto = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
      if (texto) return texto;
      fallas.push(`${modelo} sin texto (${j.candidates?.[0]?.finishReason || j.promptFeedback?.blockReason || "?"})`);
    } catch (e) {
      fallas.push(`${modelo} ${e?.name === "TimeoutError" ? "tardó más de 20 s" : e?.message} (${Math.round((Date.now() - t0) / 1000)} s)`);
    }
  }
  throw new Error(fallas.join(" ; "));
}

// Modelos Gemini disponibles para la clave (solo nombres; para elegir el correcto).
export async function modelosGemini() {
  const clave = limpiarClave(process.env.GEMINI_API_KEY || process.env.GEMINI);
  if (!clave) return [];
  const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": clave }, signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => m.name.replace("models/", ""));
}

// --- Claude por API (cobra del saldo de la consola) ---
let cliente = null;
async function conClaude(titulo, cuerpo) {
  cliente ||= new Anthropic({ apiKey: limpiarClave(process.env.ANTHROPIC_API_KEY) });
  const r = await cliente.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 2000,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SISTEMA,
    messages: [{ role: "user", content: mensaje(titulo, cuerpo) }],
  });
  if (r.stop_reason === "refusal") throw new Error("claude refusal");
  return r.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
}

function proveedores() {
  const lista = [];
  const hayGemini = Boolean(limpiarClave(process.env.GEMINI_API_KEY || process.env.GEMINI));
  if (hayGemini) lista.push(["gemini", conGemini]);
  const respaldoClaude = (process.env.REDACTOR_RESPALDO || "").trim() === "claude";
  if (limpiarClave(process.env.ANTHROPIC_API_KEY) && (!hayGemini || respaldoClaude)) lista.push(["claude", conClaude]);
  return lista;
}

export async function redactar({ titulo, cuerpo }) {
  if (!cuerpo) return null;
  const errores = [];
  for (const [nombre, fn] of proveedores()) {
    try {
      const texto = await fn(titulo, cuerpo);
      if (!texto) continue;
      ultimoProveedor = nombre;
      if (texto.includes("SIN_RESPUESTA")) {
        if (/[¿?]/.test(titulo)) return { texto: null, sinRespuesta: true };
        errores.push(`${nombre}: contestó SIN_RESPUESTA a un titular sin pregunta`);
        continue; // sin pregunta en el titular, "SIN_RESPUESTA" es un error del modelo: probar el siguiente
      }
      const limpio = limpiarRedaccion(texto);
      if (!limpio) {
        errores.push(`${nombre}: texto descartado (incompleto o con notas del modelo): ${texto.slice(0, 80)}`);
        continue;
      }
      return { texto: limpio, sinRespuesta: false };
    } catch (e) {
      errores.push(`${nombre}: ${e?.status || ""} ${e?.message || e}`.slice(0, 250));
    }
  }
  if (errores.length) ultimoError = errores.join(" | ");
  return null;
}
