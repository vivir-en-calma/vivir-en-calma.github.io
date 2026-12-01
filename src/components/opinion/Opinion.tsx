"use client";

import { useEffect, useState } from "react";
import { useLocal } from "@/components/cartilla/storage";
import "./opinion.css";

// Formulario de opinión al final de la cartilla. El sitio es estático, así que las
// respuestas se envían con Web3Forms (web3forms.com), que las reenvía al correo del
// proyecto. Si Web3Forms falla (o aún no hay clave), se ofrece enviarlas desde la
// aplicación de correo de la persona (mailto), con el mensaje ya escrito.
const DESTINO = "martha.torres@urosario.edu.co";
const ASUNTO = "Opinión sobre la cartilla «Vivir en calma»";
// Clave pública de Web3Forms (llega al correo de destino al registrarlo en web3forms.com).
const CLAVE_WEB3FORMS = "cc728b63-f690-4fee-a3a3-86c937a4d7c6";

const PREGUNTAS = [
  { id: "util", texto: "¿Qué tan útil te ha resultado la cartilla?" },
  { id: "facil", texto: "¿Qué tan fácil ha sido usarla?" },
  { id: "mejorar", texto: "¿Qué podríamos mejorar?" },
] as const;

type Respuestas = Record<(typeof PREGUNTAS)[number]["id"], string>;
const VACIAS: Respuestas = { util: "", facil: "", mejorar: "" };

function enlaceCorreo(resp: Respuestas) {
  const cuerpo = PREGUNTAS.map((p) => `${p.texto}\n${resp[p.id].trim() || "(sin respuesta)"}`).join("\n\n");
  return `mailto:${DESTINO}?subject=${encodeURIComponent(ASUNTO)}&body=${encodeURIComponent(cuerpo)}`;
}

export default function Opinion() {
  // El borrador se guarda en el dispositivo hasta que se envía.
  const [resp, setResp] = useLocal<Respuestas>("opinion-borrador", VACIAS);
  const [estado, setEstado] = useState<"listo" | "enviando" | "enviado" | "correo">("listo");
  const [lento, setLento] = useState(false);
  const algo = PREGUNTAS.some((p) => resp[p.id].trim());

  useEffect(() => {
    if (estado !== "enviando") return setLento(false);
    const t = window.setTimeout(() => setLento(true), 5000);
    return () => window.clearTimeout(t);
  }, [estado]);

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!algo || estado === "enviando") return;
    // Campo trampa: las personas no lo ven; si viene lleno, es un robot.
    if ((e.currentTarget.elements.namedItem("botcheck") as HTMLInputElement).checked) return;
    if (!CLAVE_WEB3FORMS) return setEstado("correo");
    setEstado("enviando");
    try {
      const datos: Record<string, string> = { access_key: CLAVE_WEB3FORMS, subject: ASUNTO, from_name: "Cartilla Vivir en calma" };
      for (const p of PREGUNTAS) datos[p.texto] = resp[p.id].trim() || "(sin respuesta)";
      const r = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(datos),
        signal: AbortSignal.timeout(30000),
      });
      const json = (await r.json().catch(() => ({}))) as { success?: boolean; message?: string };
      if (!r.ok || json.success !== true) throw new Error(json.message || String(r.status));
      setResp(VACIAS);
      setEstado("enviado");
    } catch (err) {
      console.warn("No se envió la opinión:", err);
      setEstado("correo");
    }
  };

  return (
    <section className="op v2-full" id="opinion" aria-labelledby="op-t">
      <div className="op-in">
        <p className="eyebrow">Tu opinión</p>
        <h2 id="op-t">Cuéntanos tu experiencia</h2>
        <p className="op-intro">
          Cuéntanos qué tan útil te ha resultado, qué tan fácil ha sido usarla y qué podríamos mejorar. Tu opinión nos ayudará a
          seguir creando recursos que respondan a tus necesidades.
        </p>

        {estado === "enviado" ? (
          <div className="op-gracias" role="status">
            <b>¡Gracias por compartir tu experiencia!</b>
            <p>Tus respuestas llegaron al equipo del Proyecto Libélula.</p>
            <button type="button" className="op-otra" onClick={() => setEstado("listo")}>
              Escribir otra opinión
            </button>
          </div>
        ) : (
          <form className="op-form" onSubmit={enviar} noValidate>
            {PREGUNTAS.map((p, k) => (
              <label key={p.id} className="op-campo">
                <span>
                  <i aria-hidden="true">{k + 1}</i>
                  {p.texto}
                </span>
                <textarea
                  rows={3}
                  value={resp[p.id]}
                  onChange={(e) => setResp((r) => ({ ...r, [p.id]: e.target.value }))}
                  maxLength={2000}
                />
              </label>
            ))}
            <input type="checkbox" name="botcheck" className="op-trampa" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <p className="op-nota">No te pedimos tu nombre ni tus datos. Puedes responder solo las preguntas que quieras.</p>
            {estado === "correo" ? (
              <div className="op-correo" role="alert">
                <p>
                  {CLAVE_WEB3FORMS ? "No pudimos enviar tus respuestas desde aquí. " : ""}
                  Puedes enviarlas desde tu correo: el mensaje ya va escrito, solo tienes que tocar «Enviar».
                </p>
                <a className="op-enviar" href={enlaceCorreo(resp)}>
                  Enviar por correo
                </a>
                <p className="op-nota">
                  Si no se abre tu correo, escribe a <b>{DESTINO}</b>. Lo que escribiste sigue guardado aquí.
                </p>
              </div>
            ) : (
              <button type="submit" className="op-enviar" disabled={!algo || estado === "enviando"}>
                {estado === "enviando" ? "Enviando…" : "Enviar mi opinión"}
              </button>
            )}
            {lento && (
              <p className="op-nota" role="status">
                Estamos enviando tus respuestas; puede tardar unos segundos más.
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
