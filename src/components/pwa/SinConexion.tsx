"use client";

import { useEffect, useState } from "react";
import { withBase } from "@/lib/paths";
import "./pwa.css";

// Uso sin conexión: registra el service worker (solo en la versión compilada) y avisa
// cuando se está viendo la copia guardada porque no hay internet.

export default function SinConexion() {
  const [enLinea, setEnLinea] = useState(true);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(withBase("/sw.js"), { scope: withBase("/") }).catch(() => {
        /* sin service worker la herramienta funciona igual, solo que no sin conexión */
      });
    }
    const actualizar = () => setEnLinea(navigator.onLine);
    actualizar();
    window.addEventListener("online", actualizar);
    window.addEventListener("offline", actualizar);
    return () => {
      window.removeEventListener("online", actualizar);
      window.removeEventListener("offline", actualizar);
    };
  }, []);

  if (enLinea) return null;
  return (
    <div className="sin-conexion" role="status">
      Sin conexión: estás usando la copia guardada en este dispositivo.
    </div>
  );
}

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// El navegador avisa una sola vez por carga de página que se puede instalar: se guarda aquí
// para que el botón siga disponible al ir a un módulo y volver.
let eventoGuardado: EventoInstalar | null = null;
const avisos = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    eventoGuardado = e as EventoInstalar;
    avisos.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    eventoGuardado = null;
    avisos.forEach((f) => f());
  });
}

/** Qué se puede ofrecer en este dispositivo: el botón de instalar, la indicación de iPhone o nada. */
function useInstalar() {
  const [, refrescar] = useState(0);
  const [iphone, setIphone] = useState(false);
  const [instalada, setInstalada] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setInstalada(standalone);
    setIphone(!standalone && /iphone|ipad|ipod/i.test(navigator.userAgent));
    const aviso = () => {
      if (!eventoGuardado && !standalone) setInstalada(window.matchMedia("(display-mode: standalone)").matches);
      refrescar((n) => n + 1);
    };
    avisos.add(aviso);
    return () => {
      avisos.delete(aviso);
    };
  }, []);

  const instalar = async () => {
    if (!eventoGuardado) return;
    const e = eventoGuardado;
    await e.prompt();
    const r = await e.userChoice;
    if (r.outcome === "accepted") eventoGuardado = null;
    avisos.forEach((f) => f());
  };
  const tipo: "boton" | "iphone" | null = instalada ? null : eventoGuardado ? "boton" : iphone ? "iphone" : null;
  return { tipo, instalar };
}

/** Botón para instalar la herramienta en el celular (o la indicación en iPhone). */
export function BotonInstalar() {
  const { tipo, instalar } = useInstalar();
  if (tipo === "boton") {
    return (
      <button type="button" className="btn instalar" onClick={instalar}>
        Instalar en mi celular
      </button>
    );
  }
  if (tipo === "iphone") {
    return (
      <p className="instalar-ios">
        Para tenerla en tu iPhone: toca <b>Compartir</b> y luego <b>Agregar a inicio</b>.
      </p>
    );
  }
  return null;
}

/** Sección «Llévala contigo»: solo aparece si en este dispositivo se puede instalar. */
export function SeccionInstalar() {
  const { tipo, instalar } = useInstalar();
  if (!tipo) return null;
  return (
    <section className="inst v2-full" aria-labelledby="inst-t">
      <div className="inst-in">
        <img src={withBase("/icon.png")} alt="" width={96} height={96} />
        <div>
          <p className="eyebrow">En tu celular</p>
          <h2 id="inst-t">Llévala contigo</h2>
          <p>Instálala como una app: tendrás su ícono en la pantalla de inicio y podrás abrirla cuando quieras, incluso sin internet.</p>
          {tipo === "boton" ? (
            <button type="button" className="btn instalar" onClick={instalar}>
              Instalar en mi celular
            </button>
          ) : (
            <ol className="inst-pasos">
              <li>
                Toca <b>Compartir</b> (el cuadrado con una flecha hacia arriba).
              </li>
              <li>
                Busca y toca <b>Agregar a inicio</b>.
              </li>
              <li>
                Toca <b>Agregar</b>. ¡Listo!
              </li>
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
