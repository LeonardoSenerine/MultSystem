/*
 * Dias em que a loja não atende (recesso e feriados), numa lista só. É daqui que saem:
 *  - o calendário de retirada (esses dias não aparecem para escolher);
 *  - os avisos e as mensagens de pedido ("a loja está fechada hoje… voltamos em …");
 *  - o "Aberto agora" e o quadro de horários (mostram "Fechado hoje" e quando abre de novo).
 *
 * Para acrescentar um dia, é só pôr uma linha com a data no formato "AAAA-MM-DD". Para um período, use `de` e `ate`
 * (os dois dias entram). Sábados e domingos já não têm retirada, então só importam os dias de semana.
 *
 * Recesso de fim de ano CONFIRMADO pelo cliente em 27/11/2026: fechada de 24/12/2026 a 03/01/2027, volta em 04/01.
 *
 * TODO: dado real. Confirmar com a Multsystems:
 *  - se a loja fecha em Carnaval (08 e 09/02/2027) e Corpus Christi (27/05/2027), que são pontos facultativos;
 *  - os feriados municipais de Itatiba.
 */

export type PeriodoSemAtendimento = {
  /** Primeiro dia, "AAAA-MM-DD". */
  de: string;
  /** Último dia (inclusive). Sem ele, é um dia só. */
  ate?: string;
  /** Aparece nos avisos: "a loja está fechada hoje (recesso de fim de ano)". */
  motivo: string;
  /** Recesso longo: o site também avisa com antecedência (quadro de horários). */
  recesso?: boolean;
};

export const DIAS_SEM_ATENDIMENTO: readonly PeriodoSemAtendimento[] = [
  { de: "2026-12-24", ate: "2027-01-03", motivo: "recesso de fim de ano", recesso: true },
  // Feriados nacionais de 2027 que caem em dia de semana (25/12/2026 e 01/01/2027 já estão no recesso).
  { de: "2027-03-26", motivo: "Sexta-feira Santa" },
  { de: "2027-04-21", motivo: "Tiradentes" },
  { de: "2027-09-07", motivo: "Independência do Brasil" },
  { de: "2027-10-12", motivo: "Nossa Senhora Aparecida" },
  { de: "2027-11-02", motivo: "Finados" },
  { de: "2027-11-15", motivo: "Proclamação da República" },
];

/** Soma dias a uma data "AAAA-MM-DD" (calendário puro, sem fuso). */
function mais(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** O período que cobre a data, se houver. */
export function periodoSemAtendimento(data: string, lista: readonly PeriodoSemAtendimento[] = DIAS_SEM_ATENDIMENTO): PeriodoSemAtendimento | undefined {
  return lista.find((p) => data >= p.de && data <= (p.ate ?? p.de));
}

/** Todas as datas da lista, uma a uma ("AAAA-MM-DD"). */
export function datasSemAtendimento(lista: readonly PeriodoSemAtendimento[] = DIAS_SEM_ATENDIMENTO): string[] {
  const datas: string[] = [];
  for (const p of lista) {
    for (let d = p.de; d <= (p.ate ?? p.de); d = mais(d, 1)) datas.push(d);
  }
  return datas;
}

/** O recesso que está acontecendo ou começa em até `antecedencia` dias de `hoje` (para avisar antes). */
export function recessoPerto(hoje: string, antecedencia = 14, lista: readonly PeriodoSemAtendimento[] = DIAS_SEM_ATENDIMENTO): PeriodoSemAtendimento | undefined {
  return lista.find((p) => p.recesso && hoje <= (p.ate ?? p.de) && hoje >= mais(p.de, -antecedencia));
}
