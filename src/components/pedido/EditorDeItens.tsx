"use client";

import { Minus, Plus, Trash2, Undo2 } from "lucide-react";
import { formatarPreco } from "@/lib/formato";
import type { ItemPedido } from "@/lib/retirada";

/** Quantidade de cada item pelo código; 0 = removido. */
export type Quantidades = Record<string, number>;

export const quantidadesIniciais = (itens: ItemPedido[]): Quantidades => Object.fromEntries(itens.map((i) => [i.codigo, i.quantidade]));

/** Itens que ficam no pedido, no formato do backend. */
export const itensQueFicam = (quantidades: Quantidades) =>
  Object.entries(quantidades)
    .filter(([, q]) => q > 0)
    .map(([codigo, quantidade]) => ({ codigo, quantidade }));

/** Nome do primeiro botão da lista: é por ele que o formulário devolve o foco quando o pedido ficaria sem itens. */
export const NOME_CAMPO_ITENS = "itens";

/**
 * Edição dos itens de um pedido: quantidade com − e + (visual do controle do carrinho), "Remover" e "Desfazer".
 * Só dá para diminuir, remover ou voltar ao que era; não há como acrescentar produtos. Os preços são os gravados.
 */
export function EditorDeItens({
  itens,
  quantidades,
  aoMudar,
  erro,
  idErro,
}: {
  itens: ItemPedido[];
  quantidades: Quantidades;
  aoMudar: (quantidades: Quantidades) => void;
  erro?: string;
  idErro?: string;
}) {
  const botao =
    "grid size-11 shrink-0 place-items-center text-brand transition-[background-color,transform] duration-150 hover:bg-tint active:scale-90 disabled:text-muted/40 disabled:hover:bg-transparent disabled:active:scale-100";
  const total = itens.reduce((s, i) => s + i.preco * (quantidades[i.codigo] ?? 0), 0);

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-small font-semibold text-ink">Itens do pedido</legend>
      <ul className="divide-y divide-line rounded-btn border border-line bg-white">
        {itens.map((i, n) => {
          const q = quantidades[i.codigo] ?? 0;
          const removido = q === 0;
          const mudar = (nova: number) => aoMudar({ ...quantidades, [i.codigo]: nova });
          return (
            <li key={i.codigo} className="grid gap-2 px-3 py-3">
              <p className={`text-small [overflow-wrap:anywhere] ${removido ? "text-muted line-through" : "text-ink"}`}>
                {i.nome}
                <span className="block text-[12px] leading-4 text-muted no-underline">
                  cód. {i.codigo} · {formatarPreco(i.preco)} cada
                </span>
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {removido ? (
                  <span className="text-small font-semibold text-muted">Item removido</span>
                ) : (
                  <div role="group" aria-label={`Quantidade de ${i.nome}`} className="flex h-11 w-32 items-center justify-between overflow-hidden rounded-btn bg-white ring-2 ring-brand">
                    <button type="button" className={botao} disabled={q <= 1} onClick={() => mudar(q - 1)} aria-label="Diminuir quantidade">
                      <Minus aria-hidden className="size-4" strokeWidth={2.75} />
                    </button>
                    <span aria-live="polite" className="min-w-0 flex-1 text-center text-[15px] leading-5 font-extrabold text-ink tabular-nums">
                      {q}
                      <span className="sr-only"> no pedido</span>
                    </span>
                    <button type="button" className={botao} disabled={q >= 999} onClick={() => mudar(q + 1)} aria-label="Aumentar quantidade">
                      <Plus aria-hidden className="size-4" strokeWidth={2.75} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  name={n === 0 ? NOME_CAMPO_ITENS : undefined}
                  aria-describedby={n === 0 && erro ? idErro : undefined}
                  onClick={() => mudar(removido ? i.quantidade : 0)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-btn px-3 text-[13px] font-bold text-muted transition-colors hover:text-brand"
                >
                  {removido ? <Undo2 aria-hidden className="size-4" /> : <Trash2 aria-hidden className="size-4" />}
                  {removido ? "Desfazer" : "Remover"}
                  <span className="sr-only"> {i.nome}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex items-baseline justify-between text-small">
        <span className="text-muted">Novo total (preços do pedido)</span>
        <span className="text-[16px] font-extrabold text-ink tabular-nums">{formatarPreco(total)}</span>
      </p>
      {erro && (
        <p id={idErro} role="alert" className="erro-campo mt-1.5 text-small text-red-700">
          {erro}
        </p>
      )}
    </fieldset>
  );
}
