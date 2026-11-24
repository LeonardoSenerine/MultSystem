"use client";

import { Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { WhatsAppIcon } from "@/components/icones-marca";
import { EVENTO_ABRIR_EDICAO, EVENTO_EDICAO_ABERTA } from "@/components/pedido/EditarPedido";
import { useBarraFixa } from "@/lib/barra-fixa";
import { evento } from "@/lib/eventos";
import { whatsappLink } from "@/lib/whatsapp";

/**
 * Barra fixa no rodapé da página do pedido, só no celular (`md:hidden`): "Falar com a loja" (verde, WhatsApp) e, quando
 * o pedido ainda pode ser editado, "Alterar pedido". Com o formulário de edição aberto ela some (os botões de salvar
 * assumem o rodapé). Respeita a área segura do iPhone. A página reserva espaço embaixo para ela não cobrir o conteúdo.
 */
export function BarraDoPedido({ whatsapp, codigo, status, podeEditar }: { whatsapp: string; codigo: string; status: string; podeEditar: boolean }) {
  const [editando, setEditando] = useState(false);
  useBarraFixa(!editando);

  useEffect(() => {
    const aoMudar = (e: Event) => setEditando(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener(EVENTO_EDICAO_ABERTA, aoMudar);
    return () => window.removeEventListener(EVENTO_EDICAO_ABERTA, aoMudar);
  }, []);

  if (editando) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-4 pt-3 shadow-[0_-8px_24px_rgb(28_47_92/0.10)] md:hidden"
      style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
    >
      {/* Dois botões: colunas iguais, mesma altura e mesmo tamanho de ícone. Com um só, ele ocupa a largura toda. */}
      <div className={`grid gap-3 ${podeEditar ? "grid-cols-2" : "grid-cols-1"}`}>
        <a
          href={whatsappLink(whatsapp, `Olá! Quero falar sobre o meu pedido de retirada ${codigo}.`)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => evento("contato_pedido", { codigo, status }, true)}
          className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn bg-whatsapp px-3 text-[14px] leading-5 whitespace-nowrap font-bold text-ink transition-[background-color,transform] active:scale-[0.98]"
        >
          <WhatsAppIcon className="size-5 shrink-0" />
          Falar com a loja
        </a>
        {podeEditar && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_EDICAO))}
            className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn border border-brand px-3 text-[14px] leading-5 whitespace-nowrap font-bold text-brand transition-[background-color,transform] active:scale-[0.98]"
          >
            <Pencil aria-hidden className="size-5 shrink-0" />
            Alterar pedido
          </button>
        )}
      </div>
    </div>
  );
}
