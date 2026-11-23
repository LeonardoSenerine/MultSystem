/*
 * Retirada na loja: tipos do pedido, o aviso de dia e hora e as mensagens de WhatsApp do painel.
 * Este arquivo é puro (sem React, sem servidor), então serve para o carrinho, para o painel e para os testes.
 *
 * Regra de dia e hora (decisão do cliente, 23/11/2026): pedido de retirada vale só em dias úteis, de segunda
 * a sexta, das 8h às 17h30, no horário de Brasília, mesmo nos sábados em que a loja ainda abre (até 12/12).
 */
import { funcionamento, horaTexto } from "@/data/horario-loja";
import { formatarPreco } from "@/lib/formato";

// ---------- Tipos (o mesmo formato que o backend devolve) ----------

export type StatusPedido = "aguardando" | "confirmado" | "pronto" | "retirado" | "cancelado";

export type TipoAviso = "horario" | "fora-do-horario" | "fim-de-semana";

export type ItemPedido = { codigo: string; nome: string; quantidade: number; preco: number };

export type Pedido = {
  id: string;
  codigo: string;
  status: StatusPedido;
  criadoEm: string;
  atualizadoEm: string;
  historico: { status: StatusPedido; em: string }[];
  cliente: { nome: string; whatsapp: string; email?: string };
  itens: ItemPedido[];
  total: number;
  observacao?: string;
  motivoCancelamento?: string;
  /** Tipo do aviso mostrado ao cliente no momento do pedido. */
  aviso: TipoAviso;
};

/** Como cada estado aparece no painel e na página do cliente. */
export const ROTULO_STATUS: Record<StatusPedido, string> = {
  aguardando: "Aguardando",
  confirmado: "Confirmado, em separação",
  pronto: "Pronto para retirada",
  retirado: "Retirado",
  cancelado: "Cancelado",
};

// ---------- Horário da retirada ----------

/** Segunda a sexta é a primeira faixa do horário da loja (8h às 17h30). */
const SEMANA = funcionamento[0];
const ABRE = SEMANA.abre ?? 8 * 60;
const FECHA = SEMANA.fecha ?? 17 * 60 + 30;

/**
 * Feriados em que a retirada não vale, no formato "AAAA-MM-DD".
 * TODO: feriados ficaram fora desta primeira versão. Quando o cliente passar a lista, é só preencher aqui;
 * um feriado em dia de semana é tratado como dia sem atendimento.
 */
const FERIADOS: readonly string[] = [];

const NOMES_DIA_LONGO = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"] as const;

type EmBrasilia = { dia: number; minutos: number; data: string };

/** Dia da semana (0 = domingo), minutos desde a meia-noite e data "AAAA-MM-DD", no horário de Brasília. */
function emBrasilia(instante: Date): EmBrasilia {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const pegar = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return {
    dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(pegar("weekday")),
    minutos: Number(pegar("hour")) * 60 + Number(pegar("minute")),
    data: `${pegar("year")}-${pegar("month")}-${pegar("day")}`,
  };
}

/** Soma dias a uma data "AAAA-MM-DD" (calendário puro, sem fuso). */
function somarDias(data: string, dias: number) {
  const [a, m, d] = data.split("-").map(Number);
  const nova = new Date(Date.UTC(a, m - 1, d + dias));
  return nova.toISOString().slice(0, 10);
}

const ehDiaUtil = (dia: number, data: string) => dia >= 1 && dia <= 5 && !FERIADOS.includes(data);

/** Próximo dia útil depois de hoje: quantos dias à frente e o dia da semana. */
function proximoDiaUtilDepois(agora: EmBrasilia) {
  for (let i = 1; i <= 14; i++) {
    const dia = (agora.dia + i) % 7;
    if (ehDiaUtil(dia, somarDias(agora.data, i))) return { daqui: i, dia };
  }
  return { daqui: 1, dia: (agora.dia + 1) % 7 };
}

/** "amanhã" ou o nome do dia ("segunda-feira"). */
const nomeDoDia = (daqui: number, dia: number) => (daqui === 1 ? "amanhã" : NOMES_DIA_LONGO[dia]);

/**
 * Quando a loja volta a atender para retirada: null se está atendendo agora, senão algo como
 * "hoje, às 8h", "amanhã, às 8h" ou "segunda-feira, às 8h".
 */
export function proximaAberturaDaRetirada(instante: Date): string | null {
  const agora = emBrasilia(instante);
  const util = ehDiaUtil(agora.dia, agora.data);
  if (util && agora.minutos >= ABRE && agora.minutos < FECHA) return null;
  if (util && agora.minutos < ABRE) return `hoje, às ${horaTexto(ABRE)}`;
  const { daqui, dia } = proximoDiaUtilDepois(agora);
  return `${nomeDoDia(daqui, dia)}, às ${horaTexto(ABRE)}`;
}

export type AvisoDoPedido = {
  tipo: TipoAviso;
  titulo: string;
  texto: string;
  /** Quando a loja volta a olhar os pedidos: "hoje", "amanhã" ou o dia da semana ("segunda-feira"). */
  proximoDiaUtil: string;
};

const HORARIO_TEXTO = `seg a sex, ${horaTexto(ABRE)} às ${horaTexto(FECHA)}`;

/** O que acontece com o pedido, conforme o dia e a hora em que ele chega (horário de Brasília). */
export function avisoDoPedido(instante: Date): AvisoDoPedido {
  const agora = emBrasilia(instante);
  const util = ehDiaUtil(agora.dia, agora.data);
  const seguinte = proximoDiaUtilDepois(agora);

  if (agora.dia === 0 || agora.dia === 6) {
    return {
      tipo: "fim-de-semana",
      titulo: "Pedido recebido no fim de semana",
      texto:
        "Pedidos feitos no sábado ou no domingo são verificados na segunda-feira de manhã. A retirada fica para segunda-feira, a partir das 8h.",
      proximoDiaUtil: NOMES_DIA_LONGO[seguinte.dia],
    };
  }

  if (util && agora.minutos >= ABRE && agora.minutos < FECHA) {
    return {
      tipo: "horario",
      titulo: "Pedido recebido",
      texto: "Recebemos seu pedido. Vamos conferir o estoque e confirmar pelo WhatsApp em breve.",
      proximoDiaUtil: "hoje",
    };
  }

  // Dia útil antes das 8h: a loja olha hoje de manhã. Depois das 17h30 (ou feriado): próximo dia útil.
  const hoje = util && agora.minutos < ABRE;
  const proximo = hoje ? "hoje" : nomeDoDia(seguinte.daqui, seguinte.dia);
  const complemento = hoje ? "" : ` Seu pedido será verificado ${proximo === "amanhã" ? "amanhã" : `na ${proximo}`} de manhã.`;
  return {
    tipo: "fora-do-horario",
    titulo: "Pedido recebido fora do horário",
    texto: `Recebemos seu pedido fora do horário de atendimento. Verificamos os pedidos todos os dias de manhã e confirmamos pelo WhatsApp. A retirada é feita só no horário de funcionamento (${HORARIO_TEXTO}).${complemento}`,
    proximoDiaUtil: proximo,
  };
}

// ---------- Mensagens de WhatsApp do painel ----------

/** "MARIA DA SILVA" → "Maria"; "joão souza" → "João". Nome já bem escrito fica como está. */
export function primeiroNome(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  if (!primeiro) return "cliente";
  if (primeiro === primeiro.toUpperCase() || primeiro === primeiro.toLowerCase()) {
    return primeiro.charAt(0).toLocaleUpperCase("pt-BR") + primeiro.slice(1).toLocaleLowerCase("pt-BR");
  }
  return primeiro;
}

const unidadesDoPedido = (p: Pedido) => p.itens.reduce((s, i) => s + i.quantidade, 0);

export function mensagemConfirmar(pedido: Pedido, linkAcompanhar: string): string {
  const n = unidadesDoPedido(pedido);
  return `Olá, ${primeiroNome(pedido.cliente.nome)}! Aqui é da Multsystems. Confirmamos o seu pedido ${pedido.codigo} (${n} ${n === 1 ? "item" : "itens"}, ${formatarPreco(pedido.total)}) e já começamos a separar. Avisamos por aqui assim que estiver pronto para retirar. O pagamento é feito na loja, na retirada (Pix, dinheiro ou cartão em até 3x sem juros). Acompanhe: ${linkAcompanhar}`;
}

/** `instante` é o momento em que a loja clica em "Pronto": fora do horário, a mensagem diz quando pode retirar. */
export function mensagemPronto(pedido: Pedido, instante: Date = new Date()): string {
  const abertura = proximaAberturaDaRetirada(instante);
  const base = `Olá, ${primeiroNome(pedido.cliente.nome)}! Seu pedido ${pedido.codigo} está pronto para retirada na Multsystems: R. Campos Sales, 508, Centro de Itatiba. Horário: ${HORARIO_TEXTO}. O pagamento é feito na retirada.`;
  return `${base}${abertura ? ` Pode retirar a partir de ${abertura}.` : ""} Até já!`;
}

export function mensagemCancelar(pedido: Pedido, motivo?: string): string {
  const razao = motivo?.trim().replace(/[.\s]+$/, "");
  return `Olá, ${primeiroNome(pedido.cliente.nome)}. Infelizmente não conseguimos atender o pedido ${pedido.codigo}${razao ? `: ${razao}` : ""}. Se quiser, respondemos por aqui com uma alternativa.`;
}

/** "(19) 99999-8888" → "5519999998888" (dígitos, com o 55 na frente). */
export function telefoneComPais(bruto: string): string {
  const d = bruto.replace(/\D/g, "");
  return d.startsWith("55") && (d.length === 12 || d.length === 13) ? d : `55${d}`;
}

/** Link do WhatsApp do cliente com a mensagem já escrita. */
export function linkWhatsAppDoCliente(pedido: Pedido, mensagem: string): string {
  return `https://wa.me/${telefoneComPais(pedido.cliente.whatsapp)}?text=${encodeURIComponent(mensagem)}`;
}
