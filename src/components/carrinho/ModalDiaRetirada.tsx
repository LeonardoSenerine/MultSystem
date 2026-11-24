"use client";

import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { FAIXA_RETIRADA, rotulosDaData, type DiaDeRetirada } from "@/lib/retirada";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;
const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"] as const;
const CABECALHO = ["seg", "ter", "qua", "qui", "sex"] as const;

const partes = (data: string) => ({ ano: Number(data.slice(0, 4)), mes: Number(data.slice(5, 7)), dia: Number(data.slice(8, 10)) });
const utc = (data: string) => {
  const p = partes(data);
  return Date.UTC(p.ano, p.mes - 1, p.dia);
};
const paraTexto = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Dia da semana com a segunda-feira em 0 (seg = 0 ... dom = 6). */
const colunaDaSemana = (data: string) => (new Date(utc(data)).getUTCDay() + 6) % 7;

/** "quarta-feira, 26 de novembro", para o leitor de tela. */
const rotuloExtenso = (data: string) => {
  const p = partes(data);
  return `${DIAS_LONGOS[new Date(utc(data)).getUTCDay()]}, ${p.dia} de ${MESES[p.mes - 1]}`;
};

type Celula = { data: string; disponivel: boolean };
type Semana = { segunda: string; celulas: Celula[]; mes: number; nomeDoMes: string };

/** Agrupa os dias disponíveis por semana (seg a sex); os dias que faltam para completar a semana ficam desabilitados. */
function montarSemanas(disponiveis: string[]): Semana[] {
  const conjunto = new Set(disponiveis);
  const segundas = [...new Set(disponiveis.map((d) => paraTexto(utc(d) - colunaDaSemana(d) * 86_400_000)))].sort();
  return segundas.map((segunda) => {
    const celulas = CABECALHO.map((_, n) => {
      const data = paraTexto(utc(segunda) + n * 86_400_000);
      return { data, disponivel: conjunto.has(data) };
    });
    const primeiro = celulas.find((c) => c.disponivel) ?? celulas[0];
    const mes = partes(primeiro.data).mes;
    return { segunda, celulas, mes, nomeDoMes: MESES[mes - 1] };
  });
}

/**
 * Modal "Escolha o dia da retirada", em forma de calendário: os dias úteis da janela agrupados por semana, numa grade
 * de 5 colunas (seg a sex). No celular é uma gaveta que sobe de baixo (até 90 dvh); a partir de 640 px, uma caixa
 * centralizada de até 480 px. Fecha com Esc, tocando fora ou em "Cancelar" sem mudar nada; "Confirmar" entrega o dia.
 * `diaAtual` (edição) é o dia que o pedido já tem: continua escolhível mesmo se já saiu da janela.
 */
export function ModalDiaRetirada({
  aberto,
  dias,
  valor,
  diaAtual,
  aoEscolher,
  aoFechar,
}: {
  aberto: boolean;
  dias: DiaDeRetirada[];
  /** Dia já escolhido ("AAAA-MM-DD") ou vazio. */
  valor: string;
  diaAtual?: string;
  aoEscolher: (data: string) => void;
  aoFechar: () => void;
}) {
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  // null = ainda não mexeu: vale o dia que já estava escolhido. Volta a null ao fechar (cada abertura começa do que está salvo).
  const [mexido, setSelecionado] = useState<string | null>(null);
  const selecionado = mexido ?? valor;
  // Guardado em ref para o efeito de abrir/fechar não reiniciar a cada renderização do pai.
  const fechar = useRef(aoFechar);
  useEffect(() => {
    fechar.current = aoFechar;
  });

  const disponiveis = useMemo(() => {
    const lista = dias.map((d) => d.data);
    if (diaAtual && !lista.includes(diaAtual) && colunaDaSemana(diaAtual) < 5) lista.push(diaAtual);
    return lista.sort();
  }, [dias, diaAtual]);
  const semanas = useMemo(() => montarSemanas(disponiveis), [disponiveis]);
  const maisCedo = dias[0]?.data;
  const ativo = selecionado && disponiveis.includes(selecionado) ? selecionado : disponiveis[0];

  // Ao abrir: trava a rolagem da página, foca o dia escolhido (ou o primeiro disponível) e, ao fechar, devolve o foco
  // a quem abriu (o botão "Escolher outro dia"). Esc fecha.
  useEffect(() => {
    if (!aberto) return;
    const quemAbriu = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const html = document.documentElement;
    const anterior = html.style.overflow;
    html.style.overflow = "hidden";
    const t = window.setTimeout(() => caixa.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus(), 80);
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        fechar.current();
      }
    };
    window.addEventListener("keydown", esc);
    return () => {
      html.style.overflow = anterior;
      window.clearTimeout(t);
      window.removeEventListener("keydown", esc);
      quemAbriu?.focus?.();
      setSelecionado(null);
    };
  }, [aberto]);

  /** Setas, Home e End: andam entre os dias disponíveis (para cima e para baixo, de semana em semana). */
  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    const i = disponiveis.indexOf(ativo);
    let proximo = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") proximo = i + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") proximo = i - 1;
    else if (e.key === "Home") proximo = 0;
    else if (e.key === "End") proximo = disponiveis.length - 1;
    else return;
    e.preventDefault();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      // Mesmo dia da semana na semana seguinte (ou anterior), se existir; senão, o vizinho mais próximo.
      const alvo = paraTexto(utc(ativo) + (e.key === "ArrowDown" ? 7 : -7) * 86_400_000);
      if (disponiveis.includes(alvo)) proximo = disponiveis.indexOf(alvo);
    }
    const data = disponiveis[Math.min(disponiveis.length - 1, Math.max(0, proximo))];
    setSelecionado(data);
    window.setTimeout(() => caixa.current?.querySelector<HTMLElement>(`[data-dia="${data}"]`)?.focus(), 0);
  }

  /** Tab fica dentro do modal. */
  function prender(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab") return;
    const focaveis = [...(caixa.current?.querySelectorAll<HTMLElement>("button:not([disabled]):not([tabindex='-1'])") ?? [])];
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  const escolhaLonga = selecionado ? rotulosDaData(selecionado).rotuloLongo : "";

  // No <body>: dentro de um formulário com animação, o `fixed` ficaria preso a ele. O pai só o desenha no navegador.
  return createPortal(
    <div
      data-open={aberto}
      inert={!aberto}
      className="modal-fundo fixed inset-0 z-[60] flex items-end justify-center bg-navy/50 sm:items-center sm:p-6"
      onClick={(e) => e.target === e.currentTarget && aoFechar()}
    >
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        onKeyDown={prender}
        className="modal-caixa relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-white sm:max-w-[480px] sm:rounded-[24px]"
      >
        <div className="shrink-0 p-5 pr-16 pb-3">
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-muted transition-colors hover:bg-tint hover:text-ink"
          >
            <X aria-hidden className="size-5" />
          </button>
          <h2 id={`${id}-titulo`} className="text-[22px] leading-7 font-extrabold tracking-tight text-ink">
            Escolha o dia da retirada
          </h2>
          <p className="mt-1 text-small text-muted">Retirada de segunda a sexta, {FAIXA_RETIRADA}</p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          <div aria-hidden className="sticky top-0 z-10 grid grid-cols-5 gap-1.5 bg-white pb-2 text-center text-[12px] leading-4 font-bold tracking-wide text-muted uppercase sm:gap-2">
            {CABECALHO.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div role="radiogroup" aria-labelledby={`${id}-titulo`} onKeyDown={teclas} className="grid gap-3">
            {semanas.map((semana, n) => {
              const trocouDeMes = n === 0 || semana.mes !== semanas[n - 1].mes;
              return (
                <div key={semana.segunda}>
                  {trocouDeMes && <p className="mb-1 text-small font-extrabold text-ink capitalize">{semana.nomeDoMes}</p>}
                  <p className="mb-1.5 text-[12px] leading-4 font-semibold text-muted">
                    Semana de {partes(semana.segunda).dia.toString().padStart(2, "0")}/{semana.segunda.slice(5, 7)}
                  </p>
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                    {semana.celulas.map((c) => {
                      const p = partes(c.data);
                      const marcado = c.disponivel && c.data === selecionado;
                      return (
                        <button
                          key={c.data}
                          type="button"
                          role="radio"
                          aria-checked={marcado}
                          aria-label={rotuloExtenso(c.data) + (c.data === maisCedo ? ", mais cedo" : "")}
                          aria-disabled={!c.disponivel}
                          disabled={!c.disponivel}
                          data-dia={c.data}
                          tabIndex={c.data === ativo ? 0 : -1}
                          onClick={() => setSelecionado(c.data)}
                          className={`flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center rounded-btn px-0.5 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                            !c.disponivel
                              ? "cursor-not-allowed bg-tint/60 text-muted/50"
                              : marcado
                                ? "bg-brand text-white"
                                : "bg-white text-ink ring-1 ring-line hover:ring-brand"
                          }`}
                        >
                          <span aria-hidden className="text-[20px] leading-6 font-extrabold tabular-nums">
                            {p.dia}
                          </span>
                          <span aria-hidden className={`text-[11px] leading-3.5 uppercase ${marcado ? "text-white/85" : "text-muted"}`}>
                            {MESES[p.mes - 1].slice(0, 3)}
                          </span>
                          {c.disponivel && c.data === maisCedo && (
                            <span aria-hidden className={`mt-0.5 rounded-full px-1.5 text-[10px] leading-4 font-bold whitespace-nowrap ${marcado ? "bg-white/20 text-white" : "bg-[#e3ebff] text-brand"}`}>
                              mais cedo
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="flex shrink-0 gap-2 border-t border-line bg-white px-5 pt-3"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            disabled={!selecionado}
            onClick={() => {
              aoEscolher(selecionado);
              aoFechar();
            }}
            className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-btn bg-brand px-3 py-2 text-center text-[15px] leading-5 font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98] disabled:opacity-50"
          >
            <span className="[overflow-wrap:anywhere]">{selecionado ? `Confirmar: ${escolhaLonga}` : "Confirmar"}</span>
          </button>
          <button
            type="button"
            onClick={aoFechar}
            className="inline-flex min-h-12 items-center justify-center rounded-btn border border-line px-4 text-[15px] leading-5 font-bold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
