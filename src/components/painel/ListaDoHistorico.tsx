"use client";

import { ChevronDown } from "lucide-react";
import { CartaoPedido } from "@/components/painel/CartaoPedido";
import type { PedidoDoPainel } from "@/components/painel/ListaDePedidos";
import { EtiquetaEtapa } from "@/components/pedido/EtiquetaEtapa";
import { formatarPreco } from "@/lib/formato";
import { horaDe } from "@/lib/historico-pedido";
import { dataDaEtapa } from "@/lib/painel-historico";
import type { DiaDeRetirada } from "@/lib/retirada";

/** Um dia da lista de Retirados ou Cancelados: o cabeçalho já vem pronto da página. */
export type DiaDoHistorico = {
  data: string;
  /** "seg, 23/11" */
  rotulo: string;
  quantidade: number;
  total: number;
  pedidos: PedidoDoPainel[];
};

const noop = () => {};

/**
 * Retirados e Cancelados organizados por dia. Cada pedido é uma linha compacta (código, nome, unidades, total, hora e
 * etapa) que abre (`details`) e mostra o cartão completo com o histórico.
 */
export function ListaDoHistorico({ dias, diasDeRetirada }: { dias: DiaDoHistorico[]; diasDeRetirada: DiaDeRetirada[] }) {
  return (
    <div className="grid gap-6">
      {dias.map((dia) => (
        <section key={dia.data} aria-labelledby={`dia-${dia.data}`}>
          <h3 id={`dia-${dia.data}`} className="mb-2 text-body font-extrabold text-ink">
            <time dateTime={dia.data}>{dia.rotulo}</time>
            <span className="font-semibold text-muted">
              {" "}
              · {dia.quantidade} {dia.quantidade === 1 ? "pedido" : "pedidos"} · {formatarPreco(dia.total)}
            </span>
          </h3>
          <ul className="grid gap-2">
            {dia.pedidos.map((p) => {
              const unidades = p.pedido.itens.reduce((s, i) => s + i.quantidade, 0);
              return (
                <li key={p.pedido.id} className="rounded-card bg-white ring-1 ring-line">
                  <details className="group">
                    <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 marker:hidden [&::-webkit-details-marker]:hidden">
                      <span className="font-extrabold text-ink tabular-nums">{p.pedido.codigo}</span>
                      <span className="min-w-0 flex-1 basis-40 truncate text-body text-ink">{p.pedido.cliente.nome}</span>
                      <span className="text-small text-muted tabular-nums">
                        {unidades} {unidades === 1 ? "unidade" : "unidades"}
                      </span>
                      <span className="text-body font-bold text-ink tabular-nums">{formatarPreco(p.pedido.total)}</span>
                      <time dateTime={dataDaEtapa(p.pedido)} className="text-small text-muted tabular-nums">
                        {horaDe(dataDaEtapa(p.pedido))}
                      </time>
                      <EtiquetaEtapa status={p.pedido.status} />
                      <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                    </summary>
                    <ul className="border-t border-line p-2 sm:p-3">
                      <CartaoPedido {...p} dias={diasDeRetirada} aoEnviar={noop} />
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
