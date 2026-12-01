"use client";

import { CircleCheck } from "lucide-react";
import { useEffect } from "react";

/**
 * Faixa "Pedido enviado!" no topo da página do pedido, logo depois de enviar (`?novo=1`). Tira o `?novo=1` do endereço
 * para que atualizar ou compartilhar a página depois não repita o aviso.
 */
export function PedidoEnviado({ codigo }: { codigo: string }) {
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return (
    <div role="status" className="flex items-start gap-3 rounded-card bg-[#e6f6ee] px-4 py-4 ring-1 ring-[#00875a]/30 lg:px-6">
      <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-[#00875a]" />
      <div className="min-w-0">
        <p className="text-[17px] leading-6 font-extrabold text-ink">Pedido enviado!</p>
        <p className="mt-0.5 text-body text-ink">
          Seu pedido <strong>{codigo}</strong> foi registrado. A loja confirma pelo WhatsApp. Guarde esta página para acompanhar.
        </p>
      </div>
    </div>
  );
}
