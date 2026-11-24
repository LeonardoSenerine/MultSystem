/*
 * Histórico de um pedido de retirada: a lista de acontecimentos (mudanças de etapa e edições) pronta para mostrar,
 * agrupada por dia, com os textos da visão do cliente e da loja. Puro (sem React), então serve para o componente
 * HistoricoDoPedido, para o painel e para os testes. Datas sempre no fuso de Brasília.
 */
import { ETAPAS, hojeEmBrasilia, rotulosDaData, somarDias, type Pedido, type StatusPedido, type ViaMensagem } from "@/lib/retirada";

const formatoDia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
const formatoHora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const formatoExtenso = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Dia de Brasília ("AAAA-MM-DD") de um instante em ISO. */
export const diaDeBrasilia = (iso: string) => formatoDia.format(new Date(iso));

/** "10:32" */
export const horaDe = (iso: string) => formatoHora.format(new Date(iso));

/** "24 de novembro, 10:32": a hora por extenso, para o leitor de tela. */
export const horaPorExtenso = (iso: string) => formatoExtenso.format(new Date(iso)).replace(" às ", ", ");

/** Título de um dia: "Hoje", "Ontem" ou "seg, 23/11". */
export function rotuloDoDia(data: string, agora: Date): string {
  const hoje = hojeEmBrasilia(agora);
  if (data === hoje) return "Hoje";
  if (data === somarDias(hoje, -1)) return "Ontem";
  return rotulosDaData(data).rotulo;
}

/** Agrupa por dia de Brasília, mantendo a ordem em que a lista veio (cada grupo abre quando o dia muda). */
export function agruparPorDia<T>(itens: T[], emDe: (item: T) => string, agora: Date): { data: string; rotulo: string; itens: T[] }[] {
  const grupos: { data: string; rotulo: string; itens: T[] }[] = [];
  for (const item of itens) {
    const data = diaDeBrasilia(emDe(item));
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.data === data) ultimo.itens.push(item);
    else grupos.push({ data, rotulo: rotuloDoDia(data, agora), itens: [item] });
  }
  return grupos;
}

/** O resumo de uma edição ("Quantidade de Mouse: 2 → 1; dia: 25/11 → 26/11") em tópicos, cada um com inicial maiúscula. */
export function dividirResumo(resumo?: string): string[] {
  if (!resumo) return [];
  return resumo
    .split(";")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1));
}

export type VisaoDoHistorico = "cliente" | "loja";

export type Acontecimento = {
  tipo: "etapa" | "edicao";
  /** Etapa (nas edições, a etapa em que o pedido estava). */
  status: StatusPedido;
  em: string;
  titulo: string;
  topicos: string[];
  /** Só a visão da loja: como a mensagem ao cliente saiu. */
  mensagem: string | null;
};

const TEXTO_VIA: Record<ViaMensagem, string> = {
  botconversa: "Mensagem enviada pelo BotConversa",
  "whatsapp-manual": "Mensagem para enviar pelo WhatsApp",
};

/** Os acontecimentos na ordem do tempo (o mais antigo primeiro), com os títulos de cada visão. */
export function acontecimentosDoPedido(pedido: Pick<Pedido, "historico" | "status" | "motivoCancelamento">, para: VisaoDoHistorico): Acontecimento[] {
  const ordenado = [...pedido.historico].sort((a, b) => a.em.localeCompare(b.em));
  return ordenado.map((h) => {
    if (h.evento === "editado") {
      const quem = h.por === "loja" ? "pela loja" : para === "loja" ? "pelo cliente" : "por você";
      return { tipo: "edicao", status: h.status, em: h.em, titulo: `Pedido alterado ${quem}`, topicos: dividirResumo(h.resumo), mensagem: null };
    }
    const motivo = h.status === "cancelado" ? pedido.motivoCancelamento?.trim() : "";
    return {
      tipo: "etapa",
      status: h.status,
      em: h.em,
      titulo: motivo ? `Cancelado: ${motivo}` : ETAPAS[h.status].longo,
      topicos: [],
      mensagem: para === "loja" && h.aviso ? TEXTO_VIA[h.aviso] : null,
    };
  });
}

/** "Último: Confirmado hoje às 10:32", a prévia do histórico fechado. */
export function previaDoUltimo(a: Acontecimento, agora: Date): string {
  const hoje = hojeEmBrasilia(agora);
  const dia = diaDeBrasilia(a.em);
  const quando = dia === hoje ? "hoje" : dia === somarDias(hoje, -1) ? "ontem" : `em ${rotulosDaData(dia).rotulo}`;
  const oQue = a.tipo === "edicao" ? "Pedido alterado" : ETAPAS[a.status].curto;
  return `Último: ${oQue} ${quando} às ${horaDe(a.em)}`;
}
