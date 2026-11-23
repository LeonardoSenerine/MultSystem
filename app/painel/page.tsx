import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AtualizarSozinho } from "@/components/painel/AtualizarSozinho";
import { CartaoPedido } from "@/components/painel/CartaoPedido";
import { sair } from "@/lib/painel-actions";
import { exigirPainel } from "@/lib/painel-auth";
import { ErroPedidosApi, listarPedidos, retiradaConfigurada } from "@/lib/pedidos-api";
import { ROTULO_STATUS, type Pedido, type StatusPedido } from "@/lib/retirada";

export const metadata: Metadata = {
  title: "Painel de pedidos",
  robots: { index: false, follow: false },
};

const ABAS: StatusPedido[] = ["aguardando", "confirmado", "pronto", "retirado", "cancelado"];
/** Nas abas de histórico, mostra só os mais recentes. */
const LIMITE_HISTORICO = 50;

const ehAba = (v: string | undefined): v is StatusPedido => ABAS.includes(v as StatusPedido);

async function Conteudo({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  await exigirPainel();
  const { aba: abaPedida } = await searchParams;
  const aba = ehAba(typeof abaPedida === "string" ? abaPedida : undefined) ? (abaPedida as StatusPedido) : "aguardando";

  let pedidos: Pedido[] = [];
  let falha = "";
  if (!retiradaConfigurada()) {
    falha = "O painel ainda não está ligado ao servidor de pedidos (faltam PEDIDOS_API_URL e PEDIDOS_API_TOKEN).";
  } else {
    try {
      pedidos = await listarPedidos();
    } catch (erro) {
      console.error("[painel] falha ao listar pedidos", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
      falha = "Não foi possível carregar os pedidos agora. A página tenta de novo sozinha a cada minuto.";
    }
  }

  const contagem = Object.fromEntries(ABAS.map((s) => [s, pedidos.filter((p) => p.status === s).length])) as Record<StatusPedido, number>;
  const daAba = pedidos.filter((p) => p.status === aba);
  const visiveis = aba === "retirado" || aba === "cancelado" ? daAba.slice(0, LIMITE_HISTORICO) : daAba;

  return (
    <>
      <AtualizarSozinho />
      {falha && (
        <p role="alert" className="mb-4 rounded-btn bg-[#fff8e1] px-4 py-3 text-small text-ink">
          {falha}
        </p>
      )}

      <nav aria-label="Estado dos pedidos" className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="flex min-w-max gap-2">
          {ABAS.map((s) => {
            const ativa = s === aba;
            const destaque = s === "aguardando" && contagem.aguardando > 0;
            return (
              <li key={s}>
                <Link
                  href={s === "aguardando" ? "/painel" : `/painel?aba=${s}`}
                  aria-current={ativa ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] leading-5 font-bold transition-colors ${
                    ativa ? "bg-brand text-white" : destaque ? "bg-[#fff3cd] text-[#7a5200] hover:bg-[#ffe9a3]" : "bg-white text-ink ring-1 ring-line hover:text-brand"
                  }`}
                >
                  {ROTULO_STATUS[s]}
                  <span
                    className={`grid min-w-6 place-items-center rounded-full px-1.5 text-[13px] leading-6 tabular-nums ${
                      ativa ? "bg-white/20 text-white" : destaque ? "bg-[#7a5200] text-white" : "bg-tint text-muted"
                    }`}
                  >
                    {contagem[s]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section aria-label={`Pedidos: ${ROTULO_STATUS[aba]}`} className="mt-5">
        {visiveis.length === 0 ? (
          <p className="rounded-card bg-white p-8 text-center text-body text-muted ring-1 ring-line">
            {falha ? "Sem dados no momento." : "Nenhum pedido nesta aba."}
          </p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {visiveis.map((p) => (
              <CartaoPedido key={`${p.id}-${p.status}`} pedido={p} />
            ))}
          </ul>
        )}
        {daAba.length > visiveis.length && (
          <p className="mt-4 text-center text-small text-muted">Mostrando os {LIMITE_HISTORICO} mais recentes de {daAba.length}.</p>
        )}
      </section>
    </>
  );
}

export default function PainelPage(props: PageProps<"/painel">) {
  return (
    <div className="min-h-[70vh] bg-tint">
      <div className="container-site pt-6 pb-16 lg:pt-8 lg:pb-24">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[26px] leading-8 font-extrabold tracking-tight text-ink lg:text-[32px] lg:leading-10">Pedidos de retirada</h1>
            <p className="text-small text-muted">A lista se atualiza sozinha a cada minuto.</p>
          </div>
          <form action={sair}>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-btn border border-line bg-white px-5 font-bold text-ink transition-colors hover:border-brand hover:text-brand"
            >
              Sair
            </button>
          </form>
        </div>
        <Suspense fallback={<div aria-busy="true" aria-label="Carregando pedidos" className="h-72 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />}>
          <Conteudo searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
