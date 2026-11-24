import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AtualizarSozinho } from "@/components/painel/AtualizarSozinho";
import { ListaDePedidos, type PedidoDoPainel } from "@/components/painel/ListaDePedidos";
import { sair } from "@/lib/painel-actions";
import { exigirPainel } from "@/lib/painel-auth";
import { ErroPedidosApi, listarPedidos, retiradaConfigurada } from "@/lib/pedidos-api";
import { urlDoSite } from "@/lib/site";
import {
  ETAPAS,
  ORDEM_ETAPAS,
  diasDeRetirada,
  linkWhatsAppDoCliente,
  mensagemDoEstado,
  rotulosDaData,
  situacaoDaRetirada,
  hojeEmBrasilia,
  type Pedido,
  type StatusPedido,
} from "@/lib/retirada";

export const metadata: Metadata = {
  title: "Painel de pedidos",
  robots: { index: false, follow: false },
};

/** Abas na mesma ordem da linha do tempo; o cancelado fecha. */
const ABAS: StatusPedido[] = [...ORDEM_ETAPAS, "cancelado"];
/** Só as etapas em andamento mostram a contagem na aba. */
const COM_CONTAGEM: StatusPedido[] = ["aguardando", "confirmado", "pronto"];
/** Nas abas de histórico, mostra só os mais recentes. */
const LIMITE_HISTORICO = 50;

/** Nas abas em andamento, a retirada mais próxima vem primeiro e, no empate, o pedido mais antigo. */
const EM_ANDAMENTO: StatusPedido[] = ["aguardando", "confirmado", "pronto"];
const SEM_DATA = "9999-99-99";

function ordenarPorRetirada(lista: Pedido[]) {
  return [...lista].sort((a, b) => (a.retirada?.data ?? SEM_DATA).localeCompare(b.retirada?.data ?? SEM_DATA) || a.criadoEm.localeCompare(b.criadoEm));
}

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
  const agora = new Date();
  const hoje = hojeEmBrasilia(agora);
  const paraHoje = pedidos.filter((p) => (p.status === "confirmado" || p.status === "pronto") && p.retirada?.data === hoje).length;
  const noDaAba = pedidos.filter((p) => p.status === aba);
  const daAba = EM_ANDAMENTO.includes(aba) ? ordenarPorRetirada(noDaAba) : noDaAba;
  const visiveis = aba === "retirado" || aba === "cancelado" ? daAba.slice(0, LIMITE_HISTORICO) : daAba;
  const dias = diasDeRetirada(agora);

  // O que cada cartão precisa que dependa de "agora" ou do servidor, já pronto (assim o navegador não recalcula nada).
  const doPainel: PedidoDoPainel[] = visiveis.map((p) => {
    const ultimo = [...p.historico].reverse().find((h) => h.status === p.status && !h.evento);
    const mensagem = ultimo?.aviso === "whatsapp-manual" ? mensagemDoEstado(p, p.status, urlDoSite(`/pedido/${p.id}`), agora) : null;
    const aberto = p.status !== "retirado" && p.status !== "cancelado";
    return {
      pedido: p,
      retirada: p.retirada
        ? { rotulo: rotulosDaData(p.retirada.data).rotulo, situacao: aberto ? situacaoDaRetirada(p.retirada.data, agora) : "futuro" }
        : null,
      linkReserva: mensagem ? linkWhatsAppDoCliente(p, mensagem) : null,
    };
  });

  return (
    <>
      <AtualizarSozinho />
      {falha && (
        <p role="alert" className="mb-4 rounded-btn bg-[#fff8e1] px-4 py-3 text-small text-ink">
          {falha}
        </p>
      )}

      <p className="mb-3 text-body font-bold text-ink">
        Para retirar hoje: {paraHoje} {paraHoje === 1 ? "pedido" : "pedidos"}
      </p>

      <nav aria-label="Estado dos pedidos" className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="flex min-w-max gap-2">
          {ABAS.map((s) => {
            const ativa = s === aba;
            const etapa = ETAPAS[s];
            const Icone = etapa.icone;
            return (
              <li key={s}>
                <Link
                  href={s === "aguardando" ? "/painel" : `/painel?aba=${s}`}
                  aria-current={ativa ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] leading-5 font-bold transition-colors ${
                    ativa ? etapa.cor.pilula : "bg-white text-ink ring-1 ring-line hover:text-brand"
                  }`}
                >
                  <Icone aria-hidden className={`size-4 shrink-0 ${ativa ? "" : etapa.cor.icone}`} />
                  {etapa.plural}
                  {COM_CONTAGEM.includes(s) && (
                    <span
                      className={`grid min-w-6 place-items-center rounded-full px-1.5 text-[13px] leading-6 tabular-nums ${
                        ativa ? "bg-white/25" : contagem[s] > 0 && s === "aguardando" ? "bg-brand text-white" : "bg-tint text-muted"
                      }`}
                    >
                      {contagem[s]}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}        </ul>
      </nav>

      <section aria-label={`Pedidos: ${ETAPAS[aba].plural}`} className="mt-5">
        <ListaDePedidos pedidos={doPainel} dias={dias} vazio={falha ? "Sem dados no momento." : "Nenhum pedido nesta aba."} />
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
