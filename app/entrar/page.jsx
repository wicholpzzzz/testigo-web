"use client";
import { useState } from "react";

export default function Entrar() {
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const r = await fetch("/api/entrar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clave }) });
      const j = await r.json();
      if (j.ok) location.href = "/";
      else setError(j.error || "No se pudo entrar.");
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="entrar">
      <style>{CSS}</style>
      <form onSubmit={enviar}>
        <img src="/icono-192.png" alt="" />
        <h1>TESTIGO</h1>
        <p>Acceso privado</p>
        <label htmlFor="clave">Contraseña</label>
        <input id="clave" type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} autoFocus />
        <button type="submit" disabled={enviando || !clave}>{enviando ? "Entrando…" : "Entrar"}</button>
        <p className="error" role="alert">{error}</p>
      </form>
    </main>
  );
}

const CSS = `
body { margin:0; background:#0e0e10; color:#f2f2f2; font-family: Inter, system-ui, sans-serif; }
.entrar { min-height:100vh; display:flex; align-items:center; justify-content:center; padding: max(24px, env(safe-area-inset-top)) 20px 24px; box-sizing:border-box }
form { width:100%; max-width:340px; display:grid; gap:12px; text-align:center }
form img { width:84px; height:84px; border-radius:50%; margin:0 auto }
h1 { font-family: Anton, Impact, sans-serif; font-weight:400; letter-spacing:.12em; font-size:40px; margin:0 }
form p { margin:0; color:#9a9aa3 }
label { text-align:left; font-size:13px; color:#9a9aa3; font-weight:700 }
input { background:#18181c; color:#f2f2f2; border:1px solid #2a2a30; border-radius:10px; padding:14px; font-size:17px }
button { background:#ffd400; color:#111; border:0; border-radius:10px; padding:14px; font-size:17px; font-weight:800; cursor:pointer }
button:disabled { opacity:.6 }
.error { color:#ff6b6b; min-height:1.2em }
`;
