"use client";

import { useEffect, useState } from "react";
import { useLocal } from "@/components/cartilla/storage";
import "./opinion.css";

// Formulario de opinión al final de la cartilla. El sitio es estático, así que las
// respuestas se envían por FormSubmit (formsubmit.co), que las reenvía al correo del
// proyecto. La primera vez, FormSubmit manda a ese correo un mensaje para activarlo.
// Cuando esté activo, se puede reemplazar el correo por el alias que da FormSubmit.
const DESTINO = "martha.torres@urosario.edu.co";
const ENVIO = `https://formsubmit.co/ajax/${DESTINO}`;

const PREGUNTAS = [
  { id: "util", texto: "¿Qué tan útil te ha resultado la cartilla?" },
  { id: "facil", texto: "¿Qué tan fácil ha sido usarla?" },
  { id: "mejorar", texto: "¿Qué podríamos mejorar?" },
] as const;

type Respuestas = Record<(typeof PREGUNTAS)[number]["id"], string>;
const VACIAS: Respuestas = { util: "", facil: "", mejorar: "" };

export default function Opinion() {
  // El borrador se guarda en el dispositivo hasta que se envía.
  const [resp, setResp] = useLocal<Respuestas>("opinion-borrador", VACIAS);
  const [estado, setEstado] = useState<
    "listo" | "enviando" | "enviado" | "error"
  >("listo");
  const [lento, setLento] = useState(false);
  const algo = PREGUNTAS.some((p) => resp[p.id].trim());

  // FormSubmit a veces tarda casi un minuto en responder: se avisa para que la persona espere.
  useEffect(() => {
    if (estado !== "enviando") return setLento(false);
    const t = window.setTimeout(() => setLento(true), 4000);
    return () => window.clearTimeout(t);
  }, [estado]);

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!algo || estado === "enviando") return;
    // Campo trampa: las personas no lo ven; si viene lleno, es un robot.
    if (
      (e.currentTarget.elements.namedItem("_honey") as HTMLInputElement).value
    )
      return;
    setEstado("enviando");
    try {
      const datos: Record<string, string> = {
        _subject: "Opinión sobre la cartilla «Vivir en calma»",
        _template: "box",
        _captcha: "false",
      };
      for (const p of PREGUNTAS)
        datos[p.texto] = resp[p.id].trim() || "(sin respuesta)";
      const r = await fetch(ENVIO, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(datos),
        signal: AbortSignal.timeout(90000),
      });
      // FormSubmit responde 200 también cuando no entrega (por ejemplo, si el formulario aún
      // no se ha activado desde el correo de destino): hay que mirar «success».
      const json = (await r.json().catch(() => ({}))) as {
        success?: string | boolean;
        message?: string;
      };
      if (!r.ok || String(json.success) !== "true")
        throw new Error(json.message || String(r.status));
      setResp(VACIAS);
      setEstado("enviado");
    } catch (err) {
      console.warn("No se envió la opinión:", err);
      setEstado("error");
    }
  };

  return (
    <section className="op v2-full" id="opinion" aria-labelledby="op-t">
      <div className="op-in">
        <p className="eyebrow">Tu opinión</p>
        <h2 id="op-t">Cuéntanos tu experiencia</h2>
        <p className="op-intro">
          Cuéntanos qué tan útil te ha resultado, qué tan fácil ha sido usarla y
          qué podríamos mejorar. Tu opinión nos ayudará a seguir creando
          recursos que respondan a tus necesidades.
        </p>

        {estado === "enviado" ? (
          <div className="op-gracias" role="status">
            <b>¡Gracias por compartir tu experiencia!</b>
            <p>Tus respuestas llegaron al equipo del Proyecto Libélula.</p>
            <button
              type="button"
              className="op-otra"
              onClick={() => setEstado("listo")}
            >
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
                  onChange={(e) =>
                    setResp((r) => ({ ...r, [p.id]: e.target.value }))
                  }
                  maxLength={2000}
                />
              </label>
            ))}
            <input
              type="text"
              name="_honey"
              className="op-trampa"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />
            <p className="op-nota">
              No te pedimos tu nombre ni tus datos. Puedes responder solo las
              preguntas que quieras.
            </p>
            {estado === "error" && (
              <p className="op-error" role="alert">
                No pudimos enviar tus respuestas. Revisa tu conexión a internet
                e inténtalo de nuevo más tarde: lo que escribiste sigue aquí.
              </p>
            )}
            <button
              type="submit"
              className="op-enviar"
              disabled={!algo || estado === "enviando"}
            >
              {estado === "enviando" ? "Enviando…" : "Enviar mi opinión"}
            </button>
            {lento && (
              <p className="op-nota" role="status">
                Estamos enviando tus respuestas. Puede tardar hasta un minuto;
                no cierres esta página.
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
