// Publica en la página de Facebook de TESTIGO la imagen + el texto que el usuario editó.
// Variables de entorno en Vercel (las pone el usuario en Settings → Environment Variables):
//   FB_PAGE_ID     → ID de la página de Facebook
//   FB_PAGE_TOKEN  → token de acceso de la página (permiso pages_manage_posts)
//   PUBLICAR_CLAVE → contraseña que se pide en la página antes de publicar
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const GRAPH = "https://graph.facebook.com/v21.0";

export async function GET() {
  // la página pregunta si ya está configurado para mostrar u ocultar el botón
  return Response.json({ configurado: Boolean(process.env.FB_PAGE_ID && process.env.FB_PAGE_TOKEN && process.env.PUBLICAR_CLAVE) });
}

export async function POST(req) {
  const { FB_PAGE_ID, FB_PAGE_TOKEN, PUBLICAR_CLAVE } = process.env;
  if (!FB_PAGE_ID || !FB_PAGE_TOKEN || !PUBLICAR_CLAVE) {
    return Response.json({ ok: false, error: "Falta conectar tu página de Facebook en Vercel." }, { status: 503 });
  }
  let datos;
  try { datos = await req.json(); } catch { return Response.json({ ok: false, error: "Solicitud inválida." }, { status: 400 }); }
  if (datos.clave !== PUBLICAR_CLAVE) {
    return Response.json({ ok: false, error: "Contraseña incorrecta." }, { status: 401 });
  }
  const texto = String(datos.texto || "").slice(0, 5000);
  const imagen = String(datos.imagen || "");
  if (!texto || !imagen.startsWith("/api/tarjeta?")) {
    return Response.json({ ok: false, error: "Falta el texto o la imagen." }, { status: 400 });
  }
  // Facebook descarga la imagen desde nuestra propia dirección pública
  const urlImagen = new URL(imagen, req.url).toString();
  const cuerpo = new URLSearchParams({ url: urlImagen, caption: texto, access_token: FB_PAGE_TOKEN });
  const r = await fetch(`${GRAPH}/${FB_PAGE_ID}/photos`, { method: "POST", body: cuerpo });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) {
    return Response.json({ ok: false, error: j.error?.message || `Facebook respondió ${r.status}` }, { status: 502 });
  }
  const id = j.post_id || j.id;
  return Response.json({ ok: true, id, enlace: `https://www.facebook.com/${id}` });
}
