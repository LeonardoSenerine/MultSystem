"use client";

import { useSyncExternalStore } from "react";
import { periodoSemAtendimento, recessoPerto } from "@/data/dias-sem-atendimento";
import { NOMES_DIAS, faixaDoDia, funcionamentoEm, horaTexto, sabadoAberto, type FaixaHorario } from "@/data/horario-loja";
import { diaEMes, somarDias } from "@/lib/retirada";

/** Minuto atual (como número, estável dentro do minuto) para o React reler a cada 30 s. */
function assinar(avisar: () => void) {
  const t = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(t);
}
const minutoAtual = () => Math.floor(Date.now() / 60_000);
const noServidor = () => 0;

/** Dia da semana (0 = domingo), minutos desde a meia-noite e data "AAAA-MM-DD", no horário de Brasília. */
function emBrasilia(minuto: number) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(minuto * 60_000));
  const pegar = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(pegar("weekday"));
  return { dia, minutos: Number(pegar("hour")) * 60 + Number(pegar("minute")), data: `${pegar("year")}-${pegar("month")}-${pegar("day")}` };
}

/** Tabela de horários válida no minuto dado (com sábado até 12/12/2026). Sem minuto (servidor): a padrão. */
const tabelaEm = (minuto: number) => funcionamentoEm(minuto ? sabadoAberto(minuto * 60_000) : false);

/**
 * "abre hoje às 8h", "abre amanhã às 8h", "abre segunda às 8h" ou, quando falta mais de uma semana (recesso),
 * "abre segunda, 04/01 às 8h". Pula os dias sem atendimento.
 */
function proximaAbertura(dia: number, minutos: number, data: string, tabela: readonly FaixaHorario[]) {
  for (let i = 0; i < 40; i++) {
    const d = (dia + i) % 7;
    const dataDoDia = somarDias(data, i);
    if (periodoSemAtendimento(dataDoDia)) continue;
    const faixa = faixaDoDia(d, tabela);
    if (faixa?.abre === undefined) continue;
    if (i === 0 && minutos >= faixa.abre) continue;
    const quando = i === 0 ? "hoje" : i === 1 ? "amanhã" : i <= 6 ? NOMES_DIAS[d] : `${NOMES_DIAS[d]}, ${diaEMes(dataDoDia)}`;
    return `abre ${quando} às ${horaTexto(faixa.abre)}`;
  }
  return "";
}

/** O estado da loja neste minuto (compartilhado pelos dois componentes abaixo). Sem minuto (servidor), `agora` é null. */
function situacaoDaLoja(minuto: number) {
  const agora = minuto ? emBrasilia(minuto) : null;
  const tabela = tabelaEm(minuto);
  // Recesso ou feriado: a loja não abre, mesmo sendo dia de semana.
  const semAtendimento = agora ? periodoSemAtendimento(agora.data) : undefined;
  const faixaHoje = agora && !semAtendimento ? faixaDoDia(agora.dia, tabela) : undefined;
  const aberto = Boolean(
    agora && faixaHoje?.abre !== undefined && faixaHoje.fecha !== undefined && agora.minutos >= faixaHoje.abre && agora.minutos < faixaHoje.fecha,
  );
  let texto = "Confira os horários";
  if (agora) {
    if (aberto) texto = `Aberto agora · fecha às ${horaTexto(faixaHoje!.fecha!)}`;
    else if (semAtendimento) texto = `Fechado hoje (${semAtendimento.motivo}) · ${proximaAbertura(agora.dia, agora.minutos, agora.data, tabela)}`;
    else texto = `Fechado agora · ${proximaAbertura(agora.dia, agora.minutos, agora.data, tabela)}`;
  }
  return { agora, tabela, semAtendimento, faixaHoje, aberto, texto };
}

/** Só a etiqueta "Aberto agora · fecha às 17h30" (ou "Fechado agora · abre amanhã às 8h"). */
export function StatusAgora({ className = "" }: { className?: string }) {
  const minuto = useSyncExternalStore(assinar, minutoAtual, noServidor);
  const { agora, aberto, texto } = situacaoDaLoja(minuto);

  // No servidor (e antes da hidratação) a etiqueta não aparece, para não divergir.
  if (!agora) return <span className={`${className} invisible`} aria-hidden>Aberto agora</span>;

  return (
    <p
      role="status"
      className={`inline-flex min-h-8 items-center gap-2.5 rounded-full px-3.5 text-[13px] leading-4 font-bold ${
        aberto ? "bg-[#e6f6ef] text-[#00734c]" : "bg-[#fdecec] text-[#b42318]"
      } ${className}`}
    >
      <span aria-hidden className={`relative size-2 rounded-full ${aberto ? "ponto-aberto bg-[#00a86b]" : "bg-[#d92d20]"}`} />
      {texto}
    </p>
  );
}

/**
 * "Aberto agora / Fechado agora" e a tabela de horários, com o dia de hoje destacado.
 * Perto de um recesso (ou durante ele), acrescenta o aviso com as datas e o dia em que a loja volta.
 * No servidor (e na primeira pintura) mostra só a tabela, sem destaque, para não divergir da hidratação.
 */
export function QuadroHorarios() {
  const minuto = useSyncExternalStore(assinar, minutoAtual, noServidor);
  const { agora, tabela, semAtendimento, aberto, texto } = situacaoDaLoja(minuto);
  const recesso = agora ? recessoPerto(agora.data) : undefined;

  return (
    <div>
      <p
        role="status"
        className={`inline-flex min-h-8 items-center gap-2.5 rounded-full px-3.5 text-[13px] leading-4 font-bold transition-colors duration-500 ${
          !agora ? "bg-tint text-muted" : aberto ? "bg-[#e6f6ef] text-[#00734c]" : "bg-[#fdecec] text-[#b42318]"
        }`}
      >
        {agora && (
          <span aria-hidden className={`relative size-2 rounded-full ${aberto ? "ponto-aberto bg-[#00a86b]" : "bg-[#d92d20]"}`} />
        )}
        {texto}
      </p>

      {recesso && (
        <p className="mt-3 rounded-btn bg-tint px-4 py-3 text-small text-ink">
          <strong>Recesso de fim de ano:</strong> a loja fica fechada de {diaEMes(recesso.de)} a {diaEMes(recesso.ate ?? recesso.de)} e volta no dia{" "}
          {diaEMes(somarDias(recesso.ate ?? recesso.de, 1))}, no horário normal.
        </p>
      )}

      {/* Sem fundo no dia de hoje: o destaque é o texto em negrito e a etiqueta, para tudo alinhar pela mesma margem. */}
      <table className="mt-3 w-full border-separate border-spacing-0 text-body">
        <caption className="sr-only">Horário de funcionamento da loja</caption>
        <tbody>
          {tabela.map((f) => {
            const hoje = agora !== null && !semAtendimento && f.dias.includes(agora.dia);
            return (
              <tr key={f.rotulo}>
                <th scope="row" className={`py-2 text-left font-semibold transition-colors ${hoje ? "text-ink" : "text-muted"}`}>
                  {f.rotulo}
                  {hoje && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 align-middle text-[11px] leading-4 font-bold text-white">hoje</span>}
                </th>
                <td className={`py-2 text-right tabular-nums ${hoje ? "font-bold text-ink" : "text-ink"}`}>
                  {f.abre !== undefined && f.fecha !== undefined ? `${horaTexto(f.abre)} às ${horaTexto(f.fecha)}` : "Fechado"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
