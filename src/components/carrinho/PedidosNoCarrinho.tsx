"use client";

import { ChevronRight, Package } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMinutoAtual } from "@/components/carrinho/EscolherDiaRetirada";
import { EtiquetaEtapa } from "@/components/pedido/EtiquetaEtapa";
import { useConta } from "@/lib/conta-cliente";
import { formatarPreco } from "@/lib/formato";
import { useMeusPedidos } from "@/lib/meus-pedidos";
import { textoDaRetiradaNaLista, type ResumoDoPedido } from "@/lib/resumo-pedido";
import type { StatusPedido } from "@/lib/retirada";

const EM_ANDAMENTO: StatusPedido[] = ["aguardando", "confirmado", "pronto"];
const MAXIMO = 3;

/**
 * "Seus pedidos" no topo do carrinho, como nas grandes lojas: os pedidos em andamento (aguardando, confirmado, pronto)
 * com a etapa e o dia da retirada, cada um levando ao acompanhamento. Pronto para retirar vem primeiro. Sem pedido em
 * andamento, não aparece nada. Usa o mesmo resumo do "Meus pedidos" (/api/meus-pedidos), sem dados pessoais.
 */
export function PedidosNoCarrinho() {
  const lista = useMeusPedidos();
  const { pronto: contaPronta, conta } = useConta();
  const minuto = useMinutoAtual();
  const [resumos, setResumos] = useState<ResumoDoPedido[] | null>(null);
  const chave = lista.map((p) => p.id).join(",");
  const conectada = Boolean(conta);

  useEffect(() => {
    if (!contaPronta || (!chave && !conectada)) return;
    const controle = new AbortController();
    fetch("/api/meus-pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: chave ? chave.split(",").slice(0, 30) : [] }),
      signal: controle.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ ok?: boolean; pedidos?: ResumoDoPedido[] }>) : null))
      .then((corpo) => corpo?.ok && corpo.pedidos && setResumos(corpo.pedidos))
      .catch(() => {});
    return () => controle.abort();
  }, [chave, conectada, contaPronta]);

  const emAndamento = (resumos ?? [])
    .filter((r) => EM_ANDAMENTO.includes(r.status))
    .sort((a, b) => Number(b.status === "pronto") - Number(a.status === "pronto") || b.criadoEm.localeCompare(a.criadoEm));
  if (emAndamento.length === 0 || !minuto) return null;
  const agora = new Date(minuto * 60_000);

  return (
    <section aria-labelledby="pedidos-carrinho-titulo" className="erro-campo mb-6 min-w-0 lg:mb-8">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="pedidos-carrinho-titulo" className="text-h3 text-ink">
          Seus pedidos
        </h2>
        <Link href="/meus-pedidos" className="inline-flex min-h-11 items-center text-small font-bold text-brand hover:underline">
          Ver todos
        </Link>
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {emAndamento.slice(0, MAXIMO).map((r) => {
          const mais = r.itens - 1;
          return (
            <li key={r.id}>
              <Link
                href={`/pedido/${r.id}`}
                className={`group flex h-full items-center gap-3 rounded-card bg-white p-4 transition-shadow hover:shadow-card ${r.status === "pronto" ? "ring-2 ring-[#00875a]" : "ring-1 ring-line"}`}
              >
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-tint text-brand">
                  <Package className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-body font-extrabold text-ink tabular-nums">{r.codigo}</span>
                    <EtiquetaEtapa status={r.status} />
                  </span>
                  <span className="mt-1 block text-small font-semibold text-ink">{textoDaRetiradaNaLista(r, agora)}</span>
                  <span className="mt-0.5 block truncate text-small text-muted">
                    {r.primeiroItem}
                    {mais > 0 ? ` e mais ${mais}` : ""} · {formatarPreco(r.total)}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
      {emAndamento.length > MAXIMO && (
        <p className="mt-2 text-small text-muted">
          e mais {emAndamento.length - MAXIMO} em andamento em{" "}
          <Link href="/meus-pedidos" className="font-bold text-brand hover:underline">
            Meus pedidos
          </Link>
        </p>
      )}
    </section>
  );
}
