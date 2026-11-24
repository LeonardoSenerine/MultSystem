"use client";

import { Pencil } from "lucide-react";
import { useId, useState } from "react";
import {
  acontecimentosDoPedido,
  agruparPorDia,
  horaDe,
  horaPorExtenso,
  previaDoUltimo,
  type Acontecimento,
  type VisaoDoHistorico,
} from "@/lib/historico-pedido";
import { ETAPAS, type Pedido } from "@/lib/retirada";

/** Quantos acontecimentos o painel mostra antes do "Ver tudo". */
const NO_PAINEL = 3;

const botaoDeAbrir =
  "inline-flex min-h-11 items-center gap-1.5 rounded-btn text-small font-bold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/**
 * Histórico do pedido: uma linha vertical (`ol`) com cada acontecimento numa bolinha com ícone (na cor da etapa, ou
 * cinza para as edições), agrupado por dia e na ordem do tempo. O mesmo componente serve para a página do cliente
 * (`para="cliente"`: fechado mostra só a prévia do último acontecimento) e para o cartão do painel (`para="loja"`:
 * mostra os 3 últimos e "Ver tudo", e a linha "Mensagem enviada pelo BotConversa"). `agora` vem do servidor (ISO),
 * para "Hoje" e "Ontem" saírem iguais no servidor e no navegador.
 */
export function HistoricoDoPedido({ pedido, para, agora }: { pedido: Pedido; para: VisaoDoHistorico; agora: string }) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const instante = new Date(agora);
  const todos = acontecimentosDoPedido(pedido, para);
  if (todos.length === 0) return null;

  const loja = para === "loja";
  const visiveis = loja && !aberto ? todos.slice(-NO_PAINEL) : todos;
  const mostrarLista = loja || aberto;
  const podeAbrir = !loja || todos.length > NO_PAINEL;
  const grupos = agruparPorDia(visiveis, (a) => a.em, instante);
  const ultimoDeTodos = visiveis[visiveis.length - 1];
  const primeiroDeTodos = visiveis[0];

  let rotuloBotao: string;
  if (loja) rotuloBotao = aberto ? "Ver menos" : `Ver tudo (${todos.length})`;
  else rotuloBotao = aberto ? "Esconder histórico" : `Ver histórico (${todos.length})`;

  return (
    <section aria-label="Histórico do pedido" className="text-small">
      {loja && <p className="mb-1 text-[13px] leading-[18px] font-bold text-ink">Histórico do pedido</p>}
      {podeAbrir && (
        <button type="button" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((v) => !v)} className={botaoDeAbrir}>
          {rotuloBotao}
        </button>
      )}
      {!mostrarLista && <p className="text-muted">{previaDoUltimo(todos[todos.length - 1], instante)}</p>}

      <div id={id}>
        {mostrarLista && (
          <ol className="mt-2">
            {grupos.flatMap((g) =>
              g.itens.map((a, n) => (
                <Item
                  key={`${a.em}-${a.tipo}-${a.status}-${n}`}
                  a={a}
                  rotuloDoDia={n === 0 ? g.rotulo : null}
                  dataDoDia={g.data}
                  primeiro={a === primeiroDeTodos}
                  ultimo={a === ultimoDeTodos}
                />
              )),
            )}
          </ol>
        )}
      </div>
    </section>
  );
}

function Item({ a, rotuloDoDia, dataDoDia, primeiro, ultimo }: { a: Acontecimento; rotuloDoDia: string | null; dataDoDia: string; primeiro: boolean; ultimo: boolean }) {
  const etapa = ETAPAS[a.status];
  const Icone = a.tipo === "edicao" ? Pencil : etapa.icone;
  const cor = a.tipo === "edicao" ? "border border-line bg-tint text-muted" : etapa.cor.pilula;
  return (
    <li className={ultimo ? "" : "pb-5"}>
      {rotuloDoDia && (
        // O subtítulo do dia fica na coluna do texto; a linha vertical passa ao lado dele.
        <p className="relative pb-2 pl-11 text-[12px] leading-4 font-bold tracking-[0.06em] text-muted uppercase">
          {!primeiro && <span aria-hidden className="absolute top-0 bottom-0 left-4 w-0.5 bg-line" />}
          <time dateTime={dataDoDia}>{rotuloDoDia}</time>
        </p>
      )}
      <div className="relative pl-11">
        {/* A linha passa por trás da bolinha; o anel branco da bolinha deixa o respiro entre as duas. */}
        {!(primeiro && ultimo) && (
          <span aria-hidden className={`absolute left-4 w-0.5 bg-line ${primeiro ? "top-4" : "top-0"} ${ultimo ? "h-4" : "-bottom-5"}`} />
        )}
        <span aria-hidden className="absolute top-0 left-0 z-10 size-8 rounded-full bg-white ring-4 ring-white">
          <span className={`grid size-8 place-items-center rounded-full ${cor}`}>
            <Icone className="size-4" />
          </span>
        </span>
        <div className="min-w-0 pt-0.5 [overflow-wrap:anywhere]">
          <p className="text-body font-semibold text-ink">
            {a.titulo}
            <span aria-hidden className="font-normal text-muted"> · </span>
            <time dateTime={a.em} className="font-normal text-muted tabular-nums">
              <span aria-hidden>{horaDe(a.em)}</span>
              <span className="sr-only">{horaPorExtenso(a.em)}</span>
            </time>
          </p>
          {a.topicos.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-muted marker:text-muted">
              {a.topicos.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          {a.mensagem && <p className="mt-0.5 text-[13px] leading-[18px] text-muted">{a.mensagem}</p>}
        </div>
      </div>
    </li>
  );
}
