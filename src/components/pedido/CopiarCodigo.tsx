"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** "Copiar código": copia o código do pedido e mostra "Copiado!" por 2 segundos. */
export function CopiarCodigo({ codigo, className = "" }: { codigo: string; className?: string }) {
  const [copiado, setCopiado] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
    } catch {
      // Sem permissão da área de transferência: seleciona o texto de apoio para a pessoa copiar à mão.
      const campo = document.createElement("textarea");
      campo.value = codigo;
      campo.setAttribute("readonly", "");
      campo.style.position = "fixed";
      campo.style.opacity = "0";
      document.body.appendChild(campo);
      campo.select();
      try {
        document.execCommand("copy");
      } catch {
        return;
      } finally {
        campo.remove();
      }
    }
    setCopiado(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-btn px-3 text-[13px] font-bold text-brand transition-colors hover:bg-brand/[0.08] ${className}`}
    >
      {copiado ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      <span aria-live="polite">{copiado ? "Copiado!" : "Copiar código"}</span>
    </button>
  );
}
