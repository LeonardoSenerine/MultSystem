"use client";

import { CalendarDays } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ModalDiaRetirada } from "@/components/carrinho/ModalDiaRetirada";
import { FAIXA_RETIRADA, diasDeRetirada, rotulosDaData, type DiaDeRetirada, type RetiradaPedido, type TipoRetirada } from "@/lib/retirada";

/** O que a pessoa marcou: "próximo dia útil" ou "escolher outro dia" (com `data` vazia até escolher). */
export type EscolhaDia = { tipo: TipoRetirada; data: string };

/** Nome das etiquetas de dia: é por ele que os formulários devolvem o foco quando falta escolher o dia. */
export const NOME_CAMPO_DIA = "retirada_data";

// Minuto atual (estável dentro do minuto), para a lista de dias acompanhar a hora sem piscar. No servidor vale 0.
const assinar = (avisar: () => void) => {
  const t = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(t);
};
const minutoAtual = () => Math.floor(Date.now() / 60_000);
const noServidor = () => 0;

/** O minuto atual no navegador (0 antes de hidratar). */
export const useMinutoAtual = () => useSyncExternalStore(assinar, minutoAtual, noServidor);

/** Lista de dias de retirada de agora. Só existe no navegador: antes de hidratar devolve null. */
export function useDiasDeRetirada(): DiaDeRetirada[] | null {
  const minuto = useMinutoAtual();
  return useMemo(() => (minuto ? diasDeRetirada(new Date(minuto * 60_000)) : null), [minuto]);
}

/**
 * Escolha inicial para um pedido que já tem dia (formulários de edição): "próximo dia útil" só se a data
 * ainda é o primeiro dia da lista e o pedido foi feito assim; senão, "escolher outro dia" com a data do pedido.
 */
export function escolhaDoPedido(retirada: RetiradaPedido | undefined, dias: DiaDeRetirada[] | null): EscolhaDia {
  if (!retirada) return { tipo: "proximo-dia-util", data: "" };
  if (retirada.tipo === "proximo-dia-util" && dias?.[0]?.data === retirada.data) return { tipo: "proximo-dia-util", data: "" };
  return { tipo: "escolhido", data: retirada.data };
}

/** O que gravar no pedido: o primeiro dia da lista ou o escolhido. Devolve null se falta escolher (ou o dia não vale mais). */
export function retiradaDaEscolha(escolha: EscolhaDia, dias: DiaDeRetirada[], diaAtual?: string): RetiradaPedido | null {
  if (escolha.tipo === "proximo-dia-util") return dias[0] ? { data: dias[0].data, tipo: "proximo-dia-util" } : null;
  const vale = dias.some((d) => d.data === escolha.data) || (diaAtual !== undefined && escolha.data === diaAtual);
  return vale ? { data: escolha.data, tipo: "escolhido" } : null;
}

/**
 * "Quando você quer retirar?": "Próximo dia útil" (já marcado, com a data) e o botão "Escolher outro dia", que abre o
 * modal em forma de calendário (`ModalDiaRetirada`). Depois da escolha o botão mostra a data e "Trocar dia".
 * `dias` null = ainda não hidratou: mostra um espaço da mesma altura, sem data, para o formulário não pular.
 * `diaAtual` (edição) é o dia que o pedido já tem, mantido no calendário mesmo se já saiu da janela.
 */
export function EscolherDiaRetirada({
  dias,
  escolha,
  aoMudar,
  erro,
  diaAtual,
}: {
  dias: DiaDeRetirada[] | null;
  escolha: EscolhaDia;
  aoMudar: (escolha: EscolhaDia) => void;
  erro?: string;
  diaAtual?: string;
}) {
  const id = useId();
  const [modal, setModal] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  // Ao fechar, o foco volta ao botão "Escolher outro dia" (o Safari não foca botões ao clicar, então não dá para confiar só no foco anterior).
  const fecharModal = useCallback(() => {
    setModal(false);
    window.setTimeout(() => botao.current?.focus(), 0);
  }, []);
  const proximo = dias?.[0];
  const doProximo = escolha.tipo === "proximo-dia-util";

  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-small font-semibold text-ink">Quando você quer retirar?</legend>

      {!dias ? (
        // Espaço reservado (mesma altura das duas opções), sem a data: ela só existe no navegador.
        <div aria-hidden className="h-24 animate-pulse rounded-btn bg-white/70 ring-1 ring-line" />
      ) : (
        <>
          <label className="block cursor-pointer">
            <input
              type="radio"
              name={`${id}-tipo`}
              checked={doProximo}
              onChange={() => aoMudar({ tipo: "proximo-dia-util", data: "" })}
              className="peer sr-only"
            />
            <span
              className={`flex min-h-11 items-center gap-3 rounded-btn bg-white px-3 py-2 text-small ring-1 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand ${
                doProximo ? "font-bold text-ink ring-2 ring-brand" : "font-medium text-ink ring-line hover:ring-brand/50"
              }`}
            >
              <Bolinha marcada={doProximo} />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                Próximo dia útil: <span className="font-bold">{proximo?.rotuloLongo}</span>
              </span>
            </span>
          </label>

          {/* Segunda opção: um botão que abre o calendário. */}
          <button
            ref={botao}
            type="button"
            name={NOME_CAMPO_DIA}
            aria-haspopup="dialog"
            aria-expanded={modal}
            aria-describedby={erro ? `${id}-erro` : undefined}
            onClick={() => setModal(true)}
            className={`flex min-h-11 w-full items-center gap-3 rounded-btn bg-white px-3 py-2 text-left text-small ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              !doProximo ? "text-ink ring-2 ring-brand" : "text-ink ring-line hover:ring-brand/50"
            } ${erro ? "ring-red-600" : ""}`}
          >
            <Bolinha marcada={!doProximo && Boolean(escolha.data)} />
            {escolha.data ? (
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-bold [overflow-wrap:anywhere]">{rotulosDaData(escolha.data).rotuloLongo}</span>
                <span className="font-bold text-brand underline">Trocar dia</span>
              </span>
            ) : (
              <span className="min-w-0 font-medium [overflow-wrap:anywhere]">Escolher outro dia</span>
            )}
            <CalendarDays aria-hidden className="size-4 shrink-0 text-brand" />
          </button>

          {erro && (
            <p id={`${id}-erro`} role="alert" className="erro-campo text-small text-red-700">
              {erro}
            </p>
          )}
          <p className="text-[13px] leading-[18px] text-muted">A retirada vale no horário da loja: segunda a sexta, {FAIXA_RETIRADA}.</p>

          <ModalDiaRetirada
            aberto={modal}
            dias={dias}
            valor={escolha.data}
            diaAtual={diaAtual}
            aoEscolher={(data) => aoMudar({ tipo: "escolhido", data })}
            aoFechar={fecharModal}
          />
        </>
      )}
    </fieldset>
  );
}

function Bolinha({ marcada }: { marcada: boolean }) {
  return (
    <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] ${marcada ? "border-brand" : "border-[#b9c3dc]"}`}>
      {marcada && <span className="size-2.5 rounded-full bg-brand" />}
    </span>
  );
}