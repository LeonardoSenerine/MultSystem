"use client";

import { Package, Store } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMinutoAtual } from "@/components/carrinho/EscolherDiaRetirada";
import { botaoPrimario, botaoSecundario, linkDeTexto } from "@/components/conta/estilos";
import { BotaoContatoPedido } from "@/components/pedido/BotaoContatoPedido";
import { EtiquetaEtapa } from "@/components/pedido/EtiquetaEtapa";
import { ligarPedidosDoAparelhoAction } from "@/lib/conta-actions";
import { useConta } from "@/lib/conta-cliente";
import type { ContaCliente } from "@/lib/conta-regras";
import { formatarPreco } from "@/lib/formato";
import { useHidratado } from "@/lib/loja-local";
import { listaAtual, tirarPedidos, useMeusPedidos } from "@/lib/meus-pedidos";
import { textoDaRetiradaNaLista, type ResumoDoPedido } from "@/lib/resumo-pedido";
import type { StatusPedido } from "@/lib/retirada";

const EM_ANDAMENTO: StatusPedido[] = ["aguardando", "confirmado", "pronto"];
const SEM_DATA = "9999-99-99";

const botaoPrincipal =
  "inline-flex min-h-13 w-full items-center justify-center rounded-btn bg-brand px-4 text-body font-bold whitespace-nowrap text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98]";

/**
 * Cartão de um pedido da lista: dois botões do mesmo tamanho (lado a lado no computador) e o "Tirar da lista".
 * Pedido que vem da conta não tem "Tirar da lista": ele pertence à conta, não ao aparelho.
 */
function CartaoDoPedido({
  r,
  whatsapp,
  agora,
  daConta,
  aoTirar,
}: {
  r: ResumoDoPedido;
  whatsapp: string;
  agora: Date;
  daConta: boolean;
  aoTirar: (id: string) => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const pronto = r.status === "pronto";
  const mais = r.itens - 1;
  return (
    <li className={`rounded-card bg-white p-5 lg:p-6 ${pronto ? "ring-2 ring-[#00875a]" : "ring-1 ring-line"}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <p className="text-[22px] leading-7 font-extrabold tracking-tight text-ink tabular-nums">{r.codigo}</p>
        <EtiquetaEtapa status={r.status} />
      </div>
      <p className="mt-2 text-body font-bold text-ink">{textoDaRetiradaNaLista(r, agora)}</p>
      <p className="mt-1 text-body text-ink [overflow-wrap:anywhere]">
        <span className="line-clamp-2">{r.primeiroItem}</span>
        {mais > 0 && <span className="block text-muted">e mais {mais} {mais === 1 ? "item" : "itens"}</span>}
      </p>
      <p className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
        <span className="text-small text-muted">
          {r.unidades} {r.unidades === 1 ? "unidade" : "unidades"}
        </span>
        <span className="text-[20px] leading-7 font-extrabold text-ink tabular-nums">{formatarPreco(r.total)}</span>
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link href={`/pedido/${r.id}`} className={botaoPrincipal}>
          Acompanhar pedido
        </Link>
        <BotaoContatoPedido whatsapp={whatsapp} codigo={r.codigo} status={r.status} className="w-full px-4" />
      </div>

      {!daConta && (
        <div className="mt-2">
          {confirmando ? (
            <p className="flex flex-wrap items-center gap-x-4 text-small text-ink">
              <span>Tirar este pedido da lista deste aparelho?</span>
              <span className="flex gap-4">
                <button type="button" onClick={() => aoTirar(r.id)} className="inline-flex min-h-11 items-center font-bold text-red-700 hover:underline">
                  Tirar
                </button>
                <button type="button" onClick={() => setConfirmando(false)} className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
                  Cancelar
                </button>
              </span>
            </p>
          ) : (
            <button type="button" onClick={() => setConfirmando(true)} className="inline-flex min-h-11 items-center text-small font-bold text-muted underline-offset-2 hover:text-red-700 hover:underline">
              Tirar da lista
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function Esqueleto() {
  return (
    <ul aria-busy="true" aria-label="Carregando seus pedidos" className="grid gap-4 lg:grid-cols-2">
      {[0, 1].map((n) => (
        <li key={n} className="h-64 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />
      ))}
    </ul>
  );
}

/** Quem não tem conta: o convite para criar uma, para os pedidos não se perderem ao limpar o navegador. */
function ConviteDaConta() {
  return (
    <div className="rounded-card bg-white p-5 ring-1 ring-line lg:p-6">
      <p className="text-body font-bold text-ink">Crie uma conta para não perder seus pedidos se limpar o navegador.</p>
      <p className="mt-1 text-small text-muted">É rápido: nome, WhatsApp e uma senha. Com a conta, os pedidos aparecem em qualquer celular ou computador.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link href="/conta/criar?proximo=/meus-pedidos" className={botaoPrimario}>
          Criar conta
        </Link>
        <Link href="/conta/entrar?proximo=/meus-pedidos" className={botaoSecundario}>
          Entrar
        </Link>
      </div>
    </div>
  );
}

/** Quem tem conta: quem está conectado e o caminho para "Trazer meus pedidos antigos". */
function FaixaDaConta({ conta }: { conta: ContaCliente }) {
  return (
    <div className="rounded-card bg-white p-4 ring-1 ring-line lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-body text-ink [overflow-wrap:anywhere]">
          Conectado como <strong className="font-bold">{conta.nome}</strong>
          {conta.verificada && <span className="text-muted"> · conta verificada</span>}
        </p>
        <Link href="/conta" className={linkDeTexto}>
          Minha conta
        </Link>
      </div>
      {!conta.verificada && (
        <p className="text-small text-muted">
          Fez pedidos antes de criar a conta?{" "}
          <Link href="/conta" className="font-bold text-brand hover:underline">
            Trazer meus pedidos antigos
          </Link>
        </p>
      )}
    </div>
  );
}

function EstadoVazio({ conta }: { conta: ContaCliente | null }) {
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div className="rounded-card bg-white p-8 text-center ring-1 ring-line lg:p-12">
        <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-full bg-tint text-brand">
          <Package className="size-7" />
        </span>
        <p className="mt-5 text-body font-bold text-ink">{conta ? "Você ainda não fez pedidos de retirada." : "Você ainda não fez pedidos de retirada neste aparelho."}</p>
        <div className="mt-6 flex justify-center">
          <Link href="/produtos" className="inline-flex min-h-12 items-center justify-center rounded-btn bg-brand px-8 font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98]">
            Ver produtos
          </Link>
        </div>
        {!conta && <p className="mt-5 text-small text-muted">Recebeu o link do pedido pelo WhatsApp? Abra por ele que o pedido aparece aqui.</p>}
      </div>
      {conta ? <FaixaDaConta conta={conta} /> : <ConviteDaConta />}
      <NotaDoRodape conectado={Boolean(conta)} />
    </div>
  );
}

/**
 * A página "Meus pedidos": lê do navegador os pedidos feitos neste aparelho, pede o resumo de cada um ao servidor
 * (/api/meus-pedidos) e mostra "Em andamento" e "Anteriores". Com a conta conectada, o servidor junta os pedidos da
 * conta (e, no primeiro acesso, os do aparelho são ligados a ela). Atualiza a cada 60 s enquanto houver pedido em
 * andamento e a aba estiver visível.
 */
export function MeusPedidos({ whatsapp }: { whatsapp: string }) {
  const hidratado = useHidratado();
  const lista = useMeusPedidos();
  const { pronto: contaPronta, conta } = useConta();
  const conectada = Boolean(conta);
  const minuto = useMinutoAtual();
  const [resumos, setResumos] = useState<ResumoDoPedido[] | null>(null);
  const [daConta, setDaConta] = useState<Set<string>>(() => new Set());
  const [erro, setErro] = useState(false);
  const conhecidos = useRef(new Set<string>());
  const ligou = useRef(false);

  const carregar = useCallback(async () => {
    const ids = listaAtual().map((p) => p.id);
    if (ids.length === 0 && !conectada) return;
    try {
      const resposta = await fetch("/api/meus-pedidos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      const corpo = (await resposta.json().catch(() => null)) as { ok?: boolean; pedidos?: ResumoDoPedido[]; removidos?: string[]; daConta?: string[] } | null;
      if (!resposta.ok || !corpo?.ok || !corpo.pedidos) throw new Error("falha");
      const novos = corpo.pedidos;
      // Pedidos que falharam nesta rodada ficam como estavam; os novos entram e os repetidos são trocados.
      setResumos((antes) => {
        const mapa = new Map((antes ?? []).map((r) => [r.id, r]));
        for (const r of novos) mapa.set(r.id, r);
        conhecidos.current = new Set(mapa.keys());
        return [...mapa.values()];
      });
      setDaConta(new Set(corpo.daConta ?? []));
      setErro(false);
      if (corpo.removidos?.length) tirarPedidos(corpo.removidos);
    } catch {
      // Com a lista já na tela, uma falha na atualização não derruba nada; sem ela, mostra o erro.
      setErro(true);
    }
  }, [conectada]);

  // Busca quando entra na lista um pedido que ainda não temos (a primeira visita, ou um pedido aberto por outro link).
  // Conectado, a primeira busca vem depois de ligar à conta os pedidos que ela já tinha neste aparelho.
  const chave = lista.map((p) => p.id).join(",");
  useEffect(() => {
    if (!hidratado || !contaPronta) return;
    const faltaAlgum = chave.split(",").some((id) => id && !conhecidos.current.has(id));
    if (!conectada) {
      if (faltaAlgum) void carregar();
      return;
    }
    if (!ligou.current) {
      ligou.current = true;
      const ids = listaAtual().map((p) => p.id);
      void (ids.length > 0 ? ligarPedidosDoAparelhoAction(ids).catch(() => null) : Promise.resolve(null)).then(() => carregar());
      return;
    }
    if (faltaAlgum) void carregar();
  }, [hidratado, contaPronta, conectada, chave, carregar]);

  const visiveis = (resumos ?? []).filter((r) => daConta.has(r.id) || lista.some((p) => p.id === r.id));
  const temAndamento = visiveis.some((r) => EM_ANDAMENTO.includes(r.status));

  useEffect(() => {
    if (!temAndamento) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void carregar();
    }, 60_000);
    return () => window.clearInterval(t);
  }, [temAndamento, carregar]);

  if (!hidratado || !contaPronta) return <Esqueleto />;

  if (lista.length === 0 && !conta) return <EstadoVazio conta={null} />;

  if (resumos === null) {
    return erro ? (
      <div role="alert" className="mx-auto max-w-xl rounded-card bg-white p-8 text-center ring-1 ring-line">
        <p className="text-body text-ink">Não conseguimos carregar os seus pedidos agora.</p>
        <button
          type="button"
          onClick={() => {
            setErro(false);
            void carregar();
          }}
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-btn bg-brand px-8 font-bold text-white transition-colors hover:bg-[#263b73]"
        >
          Tentar de novo
        </button>
      </div>
    ) : (
      <Esqueleto />
    );
  }

  if (visiveis.length === 0) return <EstadoVazio conta={conta} />;

  const agora = new Date(minuto * 60_000);
  const emAndamento = visiveis
    .filter((r) => EM_ANDAMENTO.includes(r.status))
    .toSorted((a, b) => (a.retirada?.data ?? SEM_DATA).localeCompare(b.retirada?.data ?? SEM_DATA) || a.criadoEm.localeCompare(b.criadoEm));
  const anteriores = visiveis.filter((r) => !EM_ANDAMENTO.includes(r.status)).toSorted((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
  const prontos = emAndamento.filter((r) => r.status === "pronto");
  const tirar = (id: string) => tirarPedidos([id]);

  return (
    <div className="grid gap-8">
      {conta ? <FaixaDaConta conta={conta} /> : <ConviteDaConta />}

      {prontos.length > 0 && (
        <div role="status" className="flex items-start gap-3 rounded-card bg-[#e6f6ef] p-5 text-[#00734c] ring-1 ring-[#00875a]/40">
          <Store aria-hidden className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0">
            <p className="text-h3 font-extrabold">Pronto para retirada</p>
            <p className="mt-1 text-body [overflow-wrap:anywhere]">
              {prontos.length === 1 ? "O pedido" : "Os pedidos"} {prontos.map((r) => r.codigo).join(", ")} {prontos.length === 1 ? "está esperando" : "estão esperando"} por você na loja.
            </p>
          </div>
        </div>
      )}

      {erro && (
        <p role="alert" className="rounded-btn bg-[#fff8e1] px-4 py-3 text-small text-ink">
          Não foi possível atualizar agora. Mostramos o que já tínhamos; a página tenta de novo sozinha.
        </p>
      )}

      {emAndamento.length > 0 && (
        <section aria-labelledby="andamento-titulo">
          <h2 id="andamento-titulo" className="mb-3 text-h3 text-ink">
            Em andamento
          </h2>
          <ul className="grid gap-4 lg:grid-cols-2">
            {emAndamento.map((r) => (
              <CartaoDoPedido key={r.id} r={r} whatsapp={whatsapp} agora={agora} daConta={daConta.has(r.id)} aoTirar={tirar} />
            ))}
          </ul>
        </section>
      )}

      {anteriores.length > 0 && (
        <section aria-labelledby="anteriores-titulo">
          <h2 id="anteriores-titulo" className="mb-3 text-h3 text-ink">
            Anteriores
          </h2>
          <ul className="grid gap-4 lg:grid-cols-2">
            {anteriores.map((r) => (
              <CartaoDoPedido key={r.id} r={r} whatsapp={whatsapp} agora={agora} daConta={daConta.has(r.id)} aoTirar={tirar} />
            ))}
          </ul>
        </section>
      )}

      <NotaDoRodape conectado={Boolean(conta)} />
    </div>
  );
}

function NotaDoRodape({ conectado }: { conectado: boolean }) {
  return (
    <p className="text-small text-muted">
      {conectado
        ? "Seus pedidos ficam guardados na sua conta. Em outro celular ou computador, é só entrar."
        : "Os pedidos ficam guardados só neste navegador. Em outro celular ou computador, abra pelo link do pedido."}
    </p>
  );
}
