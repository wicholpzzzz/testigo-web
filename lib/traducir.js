import { unstable_cache } from "next/cache";

// Traduce al español las notas de medios en inglés.
// 1) traductor gratuito (motor de Google Translate, no oficial: puede rechazar si hay muchas solicitudes)
// 2) si falla y existe ANTHROPIC_API_KEY en Vercel, Claude como respaldo
// Cada noticia se traduce una vez y queda guardada en la caché de datos de Vercel (no se cachean los fallos).

export async function google(texto) {
  if (!texto) return "";
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=es&dt=t&q=${encodeURIComponent(texto)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!r.ok) throw new Error(`google ${r.status}`);
  const j = await r.json();
  return j[0].map((s) => s[0]).join("").trim();
}

async function claude(titulo, resumen) {
  const clave = process.env.ANTHROPIC_API_KEY;
  if (!clave) throw new Error("sin clave");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": clave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 800,
      messages: [{
        role: "user",
        content: `Traduce al español de México este titular y resumen de noticia, de forma fiel y natural, sin agregar nada. Conserva nombres propios. Responde SOLO con JSON {"titulo":"...","resumen":"..."}.\n\nTITULAR: ${titulo}\nRESUMEN: ${resumen || ""}`,
      }],
    }),
  });
  if (!r.ok) throw new Error(`claude ${r.status}`);
  const j = await r.json();
  const txt = j.content?.[0]?.text || "";
  const m = txt.match(/\{[\s\S]*\}/);
  const out = JSON.parse(m ? m[0] : txt);
  if (!out.titulo) throw new Error("claude sin titulo");
  return out;
}

async function traducirSinCache(titulo, resumen) {
  try {
    const [t, r] = await Promise.all([google(titulo), google(resumen)]);
    if (t) return { titulo: t, resumen: r, motor: "google" };
  } catch {}
  const out = await claude(titulo, resumen); // si tampoco hay Claude, lanza error y no se guarda
  return { titulo: out.titulo, resumen: out.resumen || "", motor: "claude" };
}

export async function traducir(item) {
  const guardada = unstable_cache(() => traducirSinCache(item.titulo, item.resumen), ["trad-v1", item.id], { revalidate: 7 * 86400 });
  try {
    return await guardada();
  } catch {
    return null; // se queda en inglés con la etiqueta EN y se reintenta en la siguiente actualización
  }
}

// Traduce varias a la vez sin saturar los servicios
export async function traducirTodas(items, simultaneas = 6) {
  const cola = [...items];
  await Promise.all(Array.from({ length: simultaneas }, async () => {
    while (cola.length) {
      const it = cola.shift();
      const t = await traducir(it);
      if (t) {
        it.titulo = t.titulo;
        it.resumen = t.resumen;
        it.traducida = true;
        it.idioma = "es";
      }
    }
  }));
}
