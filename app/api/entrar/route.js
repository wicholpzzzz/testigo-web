import { firma } from "../../../middleware";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const clave = (process.env.TESTIGO_CLAVE || "").trim(); // sin espacios ni saltos de línea sobrantes
  let datos = {};
  try { datos = await req.json(); } catch {}
  if (!clave || String(datos.clave || "").trim() !== clave) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos repetidos
    return Response.json({ ok: false, error: "Contraseña incorrecta." }, { status: 401 });
  }
  const res = Response.json({ ok: true });
  // se queda guardada un año en este dispositivo
  res.headers.set("Set-Cookie", `testigo=${await firma(clave)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
  return res;
}
