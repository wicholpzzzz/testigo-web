import { NextResponse } from "next/server";
import { firmaValida } from "./lib/firma";

// La página es privada: sin la contraseña (TESTIGO_CLAVE en Vercel) solo se ve la pantalla de acceso.
// Quedan libres solo la pantalla de acceso y los archivos del ícono para la pantalla de inicio del iPhone.
const LIBRES = [/^\/entrar$/, /^\/api\/entrar$/, /^\/_next\/static\//, /^\/(icono|apple-touch-icon)[^/]*\.png$/, /^\/manifest\.webmanifest$/, /^\/favicon/];

export async function firma(clave) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`testigo:${clave}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function middleware(req) {
  const clave = (process.env.TESTIGO_CLAVE || "").trim();
  if (!clave) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (LIBRES.some((r) => r.test(pathname))) return NextResponse.next();
  // Publicación automática: /api/auto valida su propia clave; /api/tarjeta pasa solo con firma HMAC válida.
  if (pathname === "/api/auto" || pathname === "/api/aviso" || pathname === "/api/vigilar") return NextResponse.next();
  // Vista previa para la Oficina: solo dibuja noticias reales de hoy (ver app/api/vista).
  if (pathname === "/api/vista") return NextResponse.next();
  if (pathname === "/api/tarjeta" && (await firmaValida(req.nextUrl.searchParams))) return NextResponse.next();
  const galleta = req.cookies.get("testigo")?.value;
  if (galleta && galleta === (await firma(clave))) return NextResponse.next();
  if (pathname.startsWith("/api/")) return new NextResponse("No autorizado", { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: "/:path*" };
