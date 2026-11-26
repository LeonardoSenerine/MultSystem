import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Campo, classeCampo } from "@/components/forms/campos";
import { AtualizarSozinho } from "@/components/painel/AtualizarSozinho";
import { CartaoDePendencia, type PendenciaDoPainel } from "@/components/painel/CartaoDePendencia";
import { NavegacaoDoPainel } from "@/components/painel/NavegacaoDoPainel";
import { formatarWhatsapp } from "@/lib/conta-regras";
import { buscarContas, listarPendencias, type ContaParaOPainel, type Pendencia } from "@/lib/contas-api";
import { sair } from "@/lib/painel-actions";
import { exigirPainel } from "@/lib/painel-auth";
import { ErroPedidosApi, retiradaConfigurada } from "@/lib/pedidos-api";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Contas dos clientes",
  robots: { index: false, follow: false },
};

const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** "há 5 min", "há 2 h", "há 1 dia". */
function haQuanto(iso: string, agora: number): string {
  const min = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return `há ${d} ${d === 1 ? "dia" : "dias"}`;
}

const dataBr = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

function paraOCartao(p: Pendencia, agora: number): PendenciaDoPainel {
  return {
    contaId: p.conta.id,
    tipo: p.tipo,
    numero: p.numero,
    nome: p.conta.nome,
    whatsapp: p.conta.whatsapp,
    whatsappFormatado: formatarWhatsapp(p.conta.whatsapp),
    quando: haQuanto(p.pedidaEm, agora),
  };
}

function ListaDePendencias({ titulo, itens, vazio }: { titulo: string; itens: PendenciaDoPainel[]; vazio: string }) {
  return (
    <section aria-label={titulo} className="mt-6">
      <h2 className="mb-3 text-h3 text-ink">
        {titulo} ({itens.length})
      </h2>
      {itens.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-center text-body text-muted ring-1 ring-line">{vazio}</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {itens.map((p) => (
            <CartaoDePendencia key={`${p.contaId}-${p.numero}`} p={p} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ResultadoDaBusca({ conta }: { conta: ContaParaOPainel }) {
  return (
    <li className="rounded-card bg-white p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-[18px] leading-6 font-extrabold text-ink [overflow-wrap:anywhere]">{conta.nome}</p>
          <p className="text-body text-ink tabular-nums">{formatarWhatsapp(conta.whatsapp)}</p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-small font-bold ${conta.verificadaEm ? "bg-[#e6f6ef] text-[#00734c]" : "bg-tint text-muted"}`}
        >
          {conta.verificadaEm ? "Verificada" : "Não verificada"}
        </span>
      </div>
      <p className="mt-2 text-small text-muted">
        Criada em {dataBr(conta.criadaEm)}
        {conta.trocaPendente && ` · troca de senha pendente (${conta.trocaPendente.numero})`}
        {conta.verificacaoPendente && ` · verificação pendente (${conta.verificacaoPendente.numero})`}
      </p>
      <div className="mt-3">
        <a
          href={whatsappLink(conta.whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center rounded-btn border border-line bg-white px-6 text-[15px] leading-5 font-bold text-ink transition-colors hover:border-brand hover:text-brand"
        >
          Abrir conversa
        </a>
      </div>
    </li>
  );
}

async function Conteudo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirPainel();
  const params = await searchParams;
  const busca = (texto(params.q) ?? "").trim().slice(0, 100);

  let pendencias: Pendencia[] = [];
  let achadas: ContaParaOPainel[] = [];
  let falha = "";
  if (!retiradaConfigurada()) {
    falha = "O painel ainda não está ligado ao servidor de pedidos (faltam PEDIDOS_API_URL e PEDIDOS_API_TOKEN).";
  } else {
    try {
      [pendencias, achadas] = await Promise.all([listarPendencias(), busca ? buscarContas(busca) : Promise.resolve([])]);
    } catch (erro) {
      console.error("[painel] falha ao listar as contas", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : "erro inesperado");
      falha = "Não foi possível carregar as contas agora. A página tenta de novo sozinha a cada minuto.";
    }
  }

  // eslint-disable-next-line react-hooks/purity -- a hora de agora só serve para "há 2 h", e esta página é sempre do pedido do usuário
  const agora = Date.now();
  const trocas = pendencias.filter((p) => p.tipo === "troca").map((p) => paraOCartao(p, agora));
  const verificacoes = pendencias.filter((p) => p.tipo === "verificacao").map((p) => paraOCartao(p, agora));

  return (
    <>
      <AtualizarSozinho />
      {falha && (
        <p role="alert" className="mb-4 rounded-btn bg-[#fff8e1] px-4 py-3 text-small text-ink">
          {falha}
        </p>
      )}

      <ListaDePendencias titulo="Pedidos de troca de senha" itens={trocas} vazio="Nenhum pedido de troca de senha em aberto." />
      <ListaDePendencias titulo="Pedidos de verificação da conta" itens={verificacoes} vazio="Nenhum pedido de verificação em aberto." />

      <section aria-label="Buscar contas" className="mt-8">
        <h2 className="mb-3 text-h3 text-ink">Buscar conta</h2>
        <form action="/painel/contas" method="get" role="search" className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Campo id="busca-conta" rotulo="Buscar por número ou nome">
            <input
              id="busca-conta"
              name="q"
              type="search"
              defaultValue={busca}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Ex.: 98888 ou Maria"
              className={`${classeCampo} h-12`}
            />
          </Campo>
          <button type="submit" className="inline-flex h-12 items-center justify-center rounded-btn bg-brand px-8 text-body font-bold text-white transition-colors hover:bg-[#263b73]">
            Buscar
          </button>
        </form>

        {busca && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p role="status" className="text-body font-bold text-ink">
                {achadas.length} {achadas.length === 1 ? "conta" : "contas"} para &ldquo;{busca}&rdquo;
              </p>
              <Link href="/painel/contas" className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
                Limpar busca
              </Link>
            </div>
            {achadas.length === 0 ? (
              <p className="mt-2 rounded-card bg-white p-6 text-center text-body text-muted ring-1 ring-line">Nenhuma conta encontrada para essa busca.</p>
            ) : (
              <ul className="mt-3 grid gap-4 lg:grid-cols-2">
                {achadas.map((c) => (
                  <ResultadoDaBusca key={c.id} conta={c} />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </>
  );
}

export default function ContasDoPainelPage(props: PageProps<"/painel/contas">) {
  return (
    <div className="min-h-[70vh] bg-tint">
      <div className="container-site pt-6 pb-16 lg:pt-8 lg:pb-24">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[26px] leading-8 font-extrabold tracking-tight text-ink lg:text-[32px] lg:leading-10">Contas dos clientes</h1>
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
        <NavegacaoDoPainel atual="contas" />
        <Suspense fallback={<div aria-busy="true" aria-label="Carregando contas" className="h-72 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />}>
          <Conteudo searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
