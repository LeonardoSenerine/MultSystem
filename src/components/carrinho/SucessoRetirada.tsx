"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { registrarPedido } from "@/lib/meus-pedidos";
import type { PedidoFeito } from "@/components/carrinho/RetirarNaLoja";
import { BotaoContatoPedido } from "@/components/pedido/BotaoContatoPedido";
import { CopiarCodigo } from "@/components/pedido/CopiarCodigo";
import { EtiquetaEtapa } from "@/components/pedido/EtiquetaEtapa";
import { rotulosDaData } from "@/lib/retirada";

/**
 * Tela de sucesso do pedido de retirada: código (com "Copiar código"), dia da retirada, o que acontece agora e os
 * botões (empilhados na largura toda no celular): acompanhar, falar com a loja e continuar comprando.
 */
export function SucessoRetirada({ pedido, whatsapp }: { pedido: PedidoFeito; whatsapp: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);

  // Leva o foco (e o leitor de tela) para o resultado, e o topo da tela de sucesso para a vista.
  useEffect(() => {
    titulo.current?.focus();
    window.scrollTo({ top: 0 });
    // O pedido entra na lista "Meus pedidos" deste aparelho.
    registrarPedido({ id: pedido.id, codigo: pedido.codigo, criadoEm: new Date().toISOString() });
  }, [pedido.id, pedido.codigo]);

  return (
    <div className="erro-campo mx-auto max-w-xl rounded-card bg-white p-5 ring-1 ring-line sm:p-6 lg:p-10">
      <CircleCheck aria-hidden className="size-16 text-[#00875a] sm:size-12" />
      <h2 ref={titulo} tabIndex={-1} className="mt-4 text-h2 text-ink outline-none">
        Pedido {pedido.codigo} enviado!
      </h2>
      <p className="mt-2">
        <EtiquetaEtapa status="aguardando" />
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2">
        <p className="text-small font-semibold text-muted">Guarde este código: é o número do seu pedido.</p>
        <CopiarCodigo codigo={pedido.codigo} className="-ml-3 sm:ml-0" />
      </div>

      <p className="mt-4 rounded-btn bg-tint px-4 py-3 text-body font-semibold text-ink">
        Retirada: {rotulosDaData(pedido.retirada.data).rotuloLongo} ({pedido.retirada.tipo === "proximo-dia-util" ? "próximo dia útil" : "dia escolhido"})
      </p>

      <div role="status" className="mt-3 rounded-btn bg-tint px-4 py-3">
        <p className="text-small font-bold text-ink">{pedido.aviso.titulo}</p>
        <p className="mt-1 text-body text-ink">{pedido.aviso.texto}</p>
      </div>
      <p className="mt-4 text-body text-muted">Pagamento na loja, na retirada. Preços e estoque são confirmados pela loja.</p>

      {/* Três botões do mesmo tamanho: empilhados no celular e em 3 colunas iguais a partir do tablet. */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link
          href={`/pedido/${pedido.id}`}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-btn bg-brand px-4 text-body font-bold whitespace-nowrap text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98]"
        >
          Acompanhar pedido
        </Link>
        <BotaoContatoPedido whatsapp={whatsapp} codigo={pedido.codigo} status="aguardando" className="w-full px-4" />
        <Link
          href="/produtos"
          className="inline-flex min-h-13 w-full items-center justify-center rounded-btn border border-line px-4 text-body font-bold whitespace-nowrap text-ink transition-colors hover:border-brand hover:text-brand"
        >
          Continuar comprando
        </Link>
      </div>
      <p className="mt-4 text-small text-muted">Guarde o link do pedido para acompanhar e alterar.</p>
      <Link href="/meus-pedidos" className="mt-1 inline-flex min-h-11 items-center text-small font-bold text-brand hover:underline">
        Ver meus pedidos
      </Link>
    </div>
  );
}
