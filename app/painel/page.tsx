import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Campo, classeCampo } from "@/components/forms/campos";
import { AtualizarSozinho } from "@/components/painel/AtualizarSozinho";
import { NavegacaoDoPainel } from "@/components/painel/NavegacaoDoPainel";
import { ListaDoHistorico, type DiaDoHistorico } from "@/components/painel/ListaDoHistorico";
import { ListaDePedidos, type PedidoDoPainel } from "@/components/painel/ListaDePedidos";
import { formatarPreco } from "@/lib/formato";
import { sair } from "@/lib/painel-actions";
import { exigirPainel } from "@/lib/painel-auth";
import {
  PERIODOS,
  PERIODO_PADRAO,
  agruparPedidosPorDia,
  buscarPedidos,
  filtrarPorPeriodo,
  lerPaginas,
  lerPeriodo,
  paginar,
  POR_PAGINA,
  somarTotal,
  type Periodo,
} from "@/lib/painel-historico";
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

/** Nas abas em andamento, a retirada mais próxima vem primeiro e, no empate, o pedido mais antigo. */
const EM_ANDAMENTO: StatusPedido[] = ["aguardando", "confirmado", "pronto"];
const SEM_DATA = "9999-99-99";

function ordenarPorRetirada(lista: Pedido[]) {
  return [...lista].sort((a, b) => (a.retirada?.data ?? SEM_DATA).localeCompare(b.retirada?.data ?? SEM_DATA) || a.criadoEm.localeCompare(b.criadoEm));
}

const ehAba = (v: string | undefined): v is StatusPedido => ABAS.includes(v as StatusPedido);
const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** Endereço do painel com a aba, o período e a página ("Carregar mais"); o que é padrão não aparece na URL. */
function enderecoDoPainel({ aba, periodo, mais, q }: { aba?: StatusPedido; periodo?: Periodo; mais?: number; q?: string }) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (aba && aba !== "aguardando") p.set("aba", aba);
  if (periodo && periodo !== PERIODO_PADRAO) p.set("periodo", periodo);
  if (mais && mais > 1) p.set("mais", String(mais));
  const resto = p.toString();
  return resto ? `/painel?${resto}` : "/painel";
}

const TITULO_PERIODO: Record<Periodo, string> = { hoje: "hoje", "7": "em 7 dias", "30": "em 30 dias", tudo: "em todo o período" };

const botaoSecundario =
  "inline-flex min-h-12 items-center justify-center rounded-btn border border-line bg-white px-6 text-body font-bold text-ink transition-colors hover:border-brand hover:text-brand";

async function Conteudo({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  await exigirPainel();
  const params = await searchParams;
  const abaPedida = texto(params.aba);
  const aba: StatusPedido = ehAba(abaPedida) ? abaPedida : "aguardando";
  const busca = (texto(params.q) ?? "").trim().slice(0, 100);
  const periodo = lerPeriodo(texto(params.periodo));
  const paginas = lerPaginas(texto(params.mais));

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

  const agora = new Date();
  const agoraIso = agora.toISOString();
  const hoje = hojeEmBrasilia(agora);
  const contagem = Object.fromEntries(ABAS.map((s) => [s, pedidos.filter((p) => p.status === s).length])) as Record<StatusPedido, number>;
  const paraHoje = pedidos.filter((p) => (p.status === "confirmado" || p.status === "pronto") && p.retirada?.data === hoje).length;
  const dias = diasDeRetirada(agora);

  // O que cada cartão precisa que dependa de "agora" ou do servidor, já pronto (assim o navegador não recalcula nada).
  const paraOPainel = (p: Pedido): PedidoDoPainel => {
    const ultimo = [...p.historico].reverse().find((h) => h.status === p.status && !h.evento);
    const mensagem = ultimo?.aviso === "whatsapp-manual" ? mensagemDoEstado(p, p.status, urlDoSite(`/pedido/${p.id}`), agora) : null;
    const aberto = p.status !== "retirado" && p.status !== "cancelado";
    return {
      pedido: p,
      agora: agoraIso,
      retirada: p.retirada
        ? { rotulo: rotulosDaData(p.retirada.data).rotulo, situacao: aberto ? situacaoDaRetirada(p.retirada.data, agora) : "futuro" }
        : null,
      linkReserva: mensagem ? linkWhatsAppDoCliente(p, mensagem) : null,
    };
  };

  const buscando = busca.length > 0;
  const historico = !buscando && (aba === "retirado" || aba === "cancelado");

  // ---- O que mostrar abaixo das abas ----
  let lista: PedidoDoPainel[] = [];
  const diasDoHistorico: DiaDoHistorico[] = [];
  let resumo = "";
  let restantes = 0;
  let totalDeResultados = 0;

  if (buscando) {
    const achados = buscarPedidos(pedidos, busca).toSorted((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    totalDeResultados = achados.length;
    const pagina = paginar(achados, paginas);
    restantes = pagina.restantes;
    lista = pagina.visiveis.map(paraOPainel);
  } else if (historico) {
    const doPeriodo = filtrarPorPeriodo(pedidos.filter((p) => p.status === aba), periodo, agora);
    const grupos = agruparPedidosPorDia(doPeriodo, agora);
    resumo = `${ETAPAS[aba].plural} ${TITULO_PERIODO[periodo]}: ${doPeriodo.length} ${doPeriodo.length === 1 ? "pedido" : "pedidos"} · ${formatarPreco(somarTotal(doPeriodo))}`;
    // Mostra POR_PAGINA pedidos por vez; o cabeçalho de cada dia continua com a contagem e a soma do dia inteiro.
    let sobra = paginas * POR_PAGINA;
    for (const g of grupos) {
      if (sobra <= 0) break;
      const mostrados = g.pedidos.slice(0, sobra);
      sobra -= mostrados.length;
      diasDoHistorico.push({ data: g.data, rotulo: g.rotuloData, quantidade: g.pedidos.length, total: g.total, pedidos: mostrados.map(paraOPainel) });
    }
    restantes = Math.max(0, doPeriodo.length - paginas * POR_PAGINA);
  } else {
    const daAba = pedidos.filter((p) => p.status === aba);
    lista = (EM_ANDAMENTO.includes(aba) ? ordenarPorRetirada(daAba) : daAba).map(paraOPainel);
  }

  const vazio = falha ? "Sem dados no momento." : buscando ? "Nenhum pedido encontrado para essa busca." : "Nenhum pedido nesta aba.";
  const maisAdiante = enderecoDoPainel({ aba: buscando ? undefined : aba, periodo, mais: paginas + 1, q: buscando ? busca : undefined });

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

      {/* Busca em todas as etapas: formulário GET comum, funciona sem JavaScript. */}
      <form action="/painel" method="get" role="search" className="mb-4 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Campo id="busca-painel" rotulo="Buscar por código, nome ou telefone">
          <input
            id="busca-painel"
            name="q"
            type="search"
            defaultValue={busca}
            maxLength={100}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Ex.: 1004, Maria ou 98888"
            className={`${classeCampo} h-12`}
          />
        </Campo>
        <button type="submit" className="inline-flex h-12 items-center justify-center rounded-btn bg-brand px-8 text-body font-bold text-white transition-colors hover:bg-[#263b73]">
          Buscar
        </button>
      </form>

      {buscando ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p role="status" className="text-body font-bold text-ink">
            {totalDeResultados} {totalDeResultados === 1 ? "resultado" : "resultados"} para &ldquo;{busca}&rdquo;
          </p>
          <Link href="/painel" className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
            Limpar busca
          </Link>
        </div>
      ) : (
        <nav aria-label="Estado dos pedidos" className="-mx-1 overflow-x-auto px-1 pb-1">
          <ul className="flex min-w-max gap-2">
            {ABAS.map((s) => {
              const ativa = s === aba;
              const etapa = ETAPAS[s];
              const Icone = etapa.icone;
              return (
                <li key={s}>
                  <Link
                    href={enderecoDoPainel({ aba: s })}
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
            })}
          </ul>
        </nav>
      )}

      {historico && (
        <div className="mt-4 grid gap-3">
          <nav aria-label="Período">
            <ul className="flex flex-wrap gap-2">
              {PERIODOS.map((p) => {
                const ativo = p.valor === periodo;
                return (
                  <li key={p.valor}>
                    <Link
                      href={enderecoDoPainel({ aba, periodo: p.valor })}
                      aria-current={ativo ? "true" : undefined}
                      className={`inline-flex min-h-11 min-w-20 items-center justify-center rounded-full px-4 text-[15px] leading-5 font-bold transition-colors ${
                        ativo ? "bg-navy text-white" : "bg-white text-ink ring-1 ring-line hover:text-brand"
                      }`}
                    >
                      {p.rotulo}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <p role="status" className="text-body font-bold text-ink">
            {resumo}
          </p>
        </div>
      )}

      <section aria-label={buscando ? "Resultados da busca" : `Pedidos: ${ETAPAS[aba].plural}`} className="mt-5">
        {historico ? (
          diasDoHistorico.length === 0 ? (
            <p className="rounded-card bg-white p-8 text-center text-body text-muted ring-1 ring-line">
              {falha ? vazio : `Nenhum pedido ${aba === "retirado" ? "retirado" : "cancelado"} neste período.`}
            </p>
          ) : (
            <ListaDoHistorico dias={diasDoHistorico} diasDeRetirada={dias} />
          )
        ) : (
          <ListaDePedidos pedidos={lista} dias={dias} vazio={vazio} />
        )}
        {restantes > 0 && (
          <div className="mt-5 flex flex-col items-center gap-2">
            <Link href={maisAdiante} scroll={false} className={botaoSecundario}>
              Carregar mais
            </Link>
            <p className="text-small text-muted">{restantes === 1 ? "Falta 1 pedido" : `Faltam ${restantes} pedidos`} para mostrar.</p>
          </div>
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
        <NavegacaoDoPainel atual="pedidos" />
        <Suspense fallback={<div aria-busy="true" aria-label="Carregando pedidos" className="h-72 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />}>
          <Conteudo searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
