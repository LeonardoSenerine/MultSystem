"use client";

import { WhatsAppIcon } from "@/components/icones-marca";
import { evento } from "@/lib/eventos";
import { whatsappLink } from "@/lib/whatsapp";

/**
 * "Falar com a loja sobre este pedido": abre o WhatsApp da loja com o código do pedido já escrito e registra o clique.
 * Serve para a página do pedido e para a tela de sucesso (o número chega por prop, como no carrinho).
 */
export function BotaoContatoPedido({ whatsapp, codigo, status, className = "" }: { whatsapp: string; codigo: string; status: string; className?: string }) {
  return (
    <a
      href={whatsappLink(whatsapp, `Olá! Quero falar sobre o meu pedido de retirada ${codigo}.`)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => evento("contato_pedido", { codigo, status }, true)}
      // Mesma altura (52 px) dos outros botões grandes ao lado; texto curto numa linha só (o código do pedido já vai na mensagem).
      className={`inline-flex min-h-13 items-center justify-center gap-2 rounded-btn bg-whatsapp px-6 text-body font-bold whitespace-nowrap text-ink transition-[background-color,transform] hover:bg-[#1fbe5a] active:scale-[0.98] ${className}`}
    >
      <WhatsAppIcon className="size-5 shrink-0" />
      Falar com a loja
    </a>
  );
}
