/*
 * Retirada na loja: tipos do pedido, o aviso de dia e hora e as mensagens de WhatsApp do painel.
 * Este arquivo é puro (sem React, sem servidor), então serve para o carrinho, para o painel e para os testes.
 *
 * Regra de dia e hora (decisão do cliente, 23/11/2026): pedido de retirada vale só em dias úteis, de segunda
 * a sexta, das 8h às 17h30, no horário de Brasília, mesmo nos sábados em que a loja ainda abre (até 12/12).
 */
import { CircleCheck, CircleX, Inbox, PackageCheck, Store, type LucideIcon } from "lucide-react";
import { datasSemAtendimento, periodoSemAtendimento } from "@/data/dias-sem-atendimento";
import { funcionamento, horaTexto } from "@/data/horario-loja";
import { formatarPreco } from "@/lib/formato";

// ---------- Tipos (o mesmo formato que o backend devolve) ----------

export type StatusPedido = "aguardando" | "confirmado" | "pronto" | "retirado" | "cancelado";

export type TipoAviso = "horario" | "fora-do-horario" | "fim-de-semana";

export type ItemPedido = { codigo: string; nome: string; quantidade: number; preco: number };

export type TipoRetirada = "proximo-dia-util" | "escolhido";

/** Dia de retirada escolhido pelo cliente. Pedidos antigos não têm: trate como opcional. */
export type RetiradaPedido = { data: string; tipo: TipoRetirada };

/** Como a mensagem ao cliente saiu quando o estado mudou. */
export type ViaMensagem = "botconversa" | "whatsapp-manual";

export type EntradaHistorico = {
  status: StatusPedido;
  em: string;
  /** Edição do pedido (com quem editou e o resumo da mudança). */
  evento?: "editado";
  por?: "cliente" | "loja";
  resumo?: string;
  /** Como a mensagem do estado saiu (só nas mudanças de estado). */
  aviso?: ViaMensagem;
};

export type Pedido = {
  id: string;
  codigo: string;
  status: StatusPedido;
  criadoEm: string;
  atualizadoEm: string;
  historico: EntradaHistorico[];
  cliente: { nome: string; whatsapp: string; email?: string };
  itens: ItemPedido[];
  total: number;
  observacao?: string;
  motivoCancelamento?: string;
  /** Tipo do aviso mostrado ao cliente no momento do pedido. */
  aviso: TipoAviso;
  retirada?: RetiradaPedido;
  /** Quando o cliente editou o pedido já confirmado; some quando o estado muda. */
  editadoPeloClienteEm?: string;
  /** Conta do cliente a que o pedido pertence (feito com ela conectada, ou ligado depois). */
  contaId?: string;
};

/**
 * Tabela única das etapas do pedido: a fonte da verdade de nomes, frases, cores, ícones e ações, usada por TODAS as
 * telas (linha do tempo, abas e cartões do painel, página do cliente, tela de sucesso, histórico). O código do
 * status (a chave) é o mesmo do backend e da API e não muda; só os textos e o visual vêm daqui.
 */
export type Etapa = {
  status: StatusPedido;
  /** Nome curto: etiqueta, abas e linha do tempo compacta. */
  curto: string;
  /** Plural, nas abas do painel ("Recebidos"). */
  plural: string;
  /** Nome na linha do tempo e nos títulos. */
  longo: string;
  /** Frase para o cliente. */
  frase: string;
  /** Texto do botão do painel que leva a esta etapa (o recebido não tem: o pedido já nasce nele). */
  acao?: string;
  icone: LucideIcon;
  /** Classes de cor (Tailwind): pílula/etiqueta, bolinha da etapa atual, botão que leva a ela e ícone sobre fundo claro. */
  cor: { pilula: string; atual: string; botao: string; icone: string };
};

export const ETAPAS: Record<StatusPedido, Etapa> = {
  aguardando: {
    status: "aguardando",
    curto: "Recebido",
    plural: "Recebidos",
    longo: "Pedido recebido",
    frase: "Recebemos seu pedido. Vamos conferir e confirmar pelo WhatsApp.",
    icone: Inbox,
    cor: { pilula: "bg-brand/10 text-brand", atual: "bg-brand/10 text-brand ring-4 ring-brand/25", botao: "bg-brand/10 text-brand hover:bg-brand/20", icone: "text-brand" },
  },
  confirmado: {
    status: "confirmado",
    curto: "Confirmado",
    plural: "Confirmados",
    longo: "Confirmado, em separação",
    frase: "Pedido confirmado. Estamos separando os produtos.",
    acao: "Confirmar pedido",
    icone: PackageCheck,
    cor: { pilula: "bg-brand text-white", atual: "bg-brand text-white ring-4 ring-brand/25", botao: "bg-brand text-white hover:bg-[#263b73]", icone: "text-brand" },
  },
  pronto: {
    status: "pronto",
    curto: "Pronto",
    plural: "Prontos",
    longo: "Pronto para retirada",
    frase: "Pode vir retirar no dia marcado, no horário da loja.",
    acao: "Marcar como pronto",
    icone: Store,
    cor: { pilula: "bg-[#00875a] text-white", atual: "bg-[#00875a] text-white ring-4 ring-[#00875a]/25", botao: "bg-[#00875a] text-white hover:bg-[#006e49]", icone: "text-[#00875a]" },
  },
  retirado: {
    status: "retirado",
    curto: "Retirado",
    plural: "Retirados",
    longo: "Retirado",
    frase: "Pedido retirado. Obrigado pela compra!",
    acao: "Marcar como retirado",
    icone: CircleCheck,
    cor: { pilula: "bg-muted text-white", atual: "bg-muted text-white ring-4 ring-muted/25", botao: "bg-muted text-white hover:bg-ink", icone: "text-muted" },
  },
  cancelado: {
    status: "cancelado",
    curto: "Cancelado",
    plural: "Cancelados",
    longo: "Cancelado",
    frase: "Este pedido foi cancelado.",
    acao: "Cancelar pedido",
    icone: CircleX,
    cor: { pilula: "bg-red-700 text-white", atual: "bg-red-700 text-white ring-4 ring-red-700/25", botao: "border border-red-700 text-red-700 hover:bg-red-50", icone: "text-red-700" },
  },
};

/** As quatro etapas da linha do tempo, na ordem (o cancelado fica fora: aparece como etiqueta). */
export const ORDEM_ETAPAS: StatusPedido[] = ["aguardando", "confirmado", "pronto", "retirado"];

/** Até onde o pedido chegou na linha do tempo (para o cancelado: a última etapa que ele alcançou). */
export function etapaAlcancada(pedido: Pick<Pedido, "status" | "historico">): number {
  if (pedido.status !== "cancelado") return ORDEM_ETAPAS.indexOf(pedido.status);
  let maior = 0;
  for (const h of pedido.historico) maior = Math.max(maior, ORDEM_ETAPAS.indexOf(h.status));
  return maior;
}

// ---------- Horário da retirada ----------

/** Segunda a sexta é a primeira faixa do horário da loja (8h às 17h30). */
const SEMANA = funcionamento[0];
const ABRE = SEMANA.abre ?? 8 * 60;
const FECHA = SEMANA.fecha ?? 17 * 60 + 30;

/**
 * Dias em que a retirada não vale ("AAAA-MM-DD"): recesso e feriados, da lista única de src/data/dias-sem-atendimento.ts.
 * Um feriado em dia de semana é tratado como dia sem atendimento.
 */
const FERIADOS: readonly string[] = datasSemAtendimento();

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
export function somarDias(data: string, dias: number) {
  const [a, m, d] = data.split("-").map(Number);
  const nova = new Date(Date.UTC(a, m - 1, d + dias));
  return nova.toISOString().slice(0, 10);
}

const ehDiaUtil = (dia: number, data: string, feriados: readonly string[] = FERIADOS) => dia >= 1 && dia <= 5 && !feriados.includes(data);

/** Dia da semana (0 = domingo) de uma data "AAAA-MM-DD". */
function diaDaSemana(data: string) {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

// ---------- Dia de retirada ----------

const NOMES_DIA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;
/** Quantos dias úteis a pessoa pode escolher, contando o primeiro. */
const DIAS_NA_JANELA = 10;

export type DiaDeRetirada = {
  /** "AAAA-MM-DD" */
  data: string;
  /** "ter, 24/11" */
  rotulo: string;
  /** "terça-feira, 24/11" */
  rotuloLongo: string;
};

/** "25/11" a partir de "2026-11-25". */
export const diaEMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/** Monta os dois rótulos de uma data qualquer (também usada para datas fora da janela, como pedidos antigos). */
export function rotulosDaData(data: string): Pick<DiaDeRetirada, "rotulo" | "rotuloLongo"> {
  const dia = diaDaSemana(data);
  return { rotulo: `${NOMES_DIA_CURTO[dia]}, ${diaEMes(data)}`, rotuloLongo: `${NOMES_DIA_LONGO[dia]}, ${diaEMes(data)}` };
}

/**
 * Dias em que o pedido pode ser retirado, no fuso de Brasília: começa no próximo dia útil DEPOIS de hoje
 * (seja qual for a hora do pedido, porque a loja confere e separa de um dia para o outro) e vai até 10 dias úteis.
 * `feriados` existe só para os testes; no site vale a lista FERIADOS.
 */
export function diasDeRetirada(instante: Date, feriados: readonly string[] = FERIADOS): DiaDeRetirada[] {
  const agora = emBrasilia(instante);
  const dias: DiaDeRetirada[] = [];
  for (let i = 1; i <= 60 && dias.length < DIAS_NA_JANELA; i++) {
    const data = somarDias(agora.data, i);
    if (ehDiaUtil((agora.dia + i) % 7, data, feriados)) dias.push({ data, ...rotulosDaData(data) });
  }
  return dias;
}

/** O primeiro dia da janela: o "próximo dia útil". */
export const proximoDiaDeRetirada = (instante: Date, feriados: readonly string[] = FERIADOS) => diasDeRetirada(instante, feriados)[0];

/**
 * Vale se a data está na janela de agora OU na de 10 minutos antes: a folga evita recusar quem abriu o formulário
 * pouco antes da meia-noite.
 */
export function dataDeRetiradaValida(data: unknown, instante: Date, feriados: readonly string[] = FERIADOS): boolean {
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const antes = new Date(instante.getTime() - 10 * 60_000);
  return [instante, antes].some((i) => diasDeRetirada(i, feriados).some((d) => d.data === data));
}

/** "hoje", "amanhã" ou o dia por extenso ("terça-feira, 24/11"), para o painel e as mensagens. */
export function descreverRetirada(data: string, instante: Date): string {
  const hoje = emBrasilia(instante).data;
  if (data === hoje) return "hoje";
  if (data === somarDias(hoje, 1)) return "amanhã";
  return rotulosDaData(data).rotuloLongo;
}

/** Situação da data de retirada de um pedido, para as etiquetas do painel. */
export function situacaoDaRetirada(data: string, instante: Date): "hoje" | "amanha" | "atrasado" | "futuro" {
  const hoje = emBrasilia(instante).data;
  if (data === hoje) return "hoje";
  if (data < hoje) return "atrasado";
  return data === somarDias(hoje, 1) ? "amanha" : "futuro";
}

/** Data de hoje em Brasília ("AAAA-MM-DD"). */
export const hojeEmBrasilia = (instante: Date) => emBrasilia(instante).data;

/** Próximo dia útil depois de hoje: quantos dias à frente e o dia da semana. */
function proximoDiaUtilDepois(agora: EmBrasilia) {
  for (let i = 1; i <= 40; i++) {
    const dia = (agora.dia + i) % 7;
    if (ehDiaUtil(dia, somarDias(agora.data, i))) return { daqui: i, dia };
  }
  return { daqui: 1, dia: (agora.dia + 1) % 7 };
}

/**
 * "amanhã", o nome do dia ("segunda-feira") quando é daqui a poucos dias ou, num recesso ou feriado longo, o dia
 * completo ("segunda-feira, 04/01"), para não dizer "segunda-feira" quando ela está a duas semanas.
 */
function nomeDoDia(daqui: number, dia: number, data: string): string {
  if (daqui === 1) return "amanhã";
  return daqui <= 4 ? NOMES_DIA_LONGO[dia] : rotulosDaData(data).rotuloLongo;
}

/** Dia útil seguinte a hoje, já com o nome pronto: { nome, data, daqui }. */
function voltaDaLoja(agora: EmBrasilia) {
  const { daqui, dia } = proximoDiaUtilDepois(agora);
  const data = somarDias(agora.data, daqui);
  return { daqui, dia, data, nome: nomeDoDia(daqui, dia, data) };
}

/**
 * Quando a loja volta a atender para retirada: null se está atendendo agora, senão algo como
 * "hoje, às 8h", "amanhã, às 8h" ou "segunda-feira, às 8h" (ou "segunda-feira, 04/01, às 8h" depois de um recesso).
 */
export function proximaAberturaDaRetirada(instante: Date): string | null {
  const agora = emBrasilia(instante);
  const util = ehDiaUtil(agora.dia, agora.data);
  if (util && agora.minutos >= ABRE && agora.minutos < FECHA) return null;
  if (util && agora.minutos < ABRE) return `hoje, às ${horaTexto(ABRE)}`;
  return `${voltaDaLoja(agora).nome}, às ${horaTexto(ABRE)}`;
}

export type AvisoDoPedido = {
  tipo: TipoAviso;
  titulo: string;
  texto: string;
  /** Quando a loja volta a olhar os pedidos: "hoje", "amanhã" ou o dia da semana ("segunda-feira"). */
  proximoDiaUtil: string;
};

/** "das 8h às 17h30" */
export const FAIXA_RETIRADA = `das ${horaTexto(ABRE)} às ${horaTexto(FECHA)}`;

const HORARIO_TEXTO = `seg a sex, ${horaTexto(ABRE)} às ${horaTexto(FECHA)}`;

/** O que acontece com o pedido, conforme o dia e a hora em que ele chega (horário de Brasília). */
export function avisoDoPedido(instante: Date): AvisoDoPedido {
  const agora = emBrasilia(instante);
  const util = ehDiaUtil(agora.dia, agora.data);
  const volta = voltaDaLoja(agora);
  const fimDeSemana = agora.dia === 0 || agora.dia === 6;
  const fechado = periodoSemAtendimento(agora.data);
  // No fim de semana comum a loja volta na segunda (sábado: daqui a 2 dias; domingo: amanhã).
  const segundaComum = volta.dia === 1 && volta.daqui === (agora.dia === 6 ? 2 : 1);
  const quandoVolta = volta.nome === "amanhã" ? "amanhã" : volta.nome.includes(",") ? `em ${volta.nome}` : `na ${volta.nome}`;

  // Loja fechada por recesso ou feriado (num dia de semana), ou fim de semana cuja segunda-feira também é feriado.
  if (fimDeSemana ? !segundaComum : Boolean(fechado)) {
    return {
      tipo: fimDeSemana ? "fim-de-semana" : "fora-do-horario",
      titulo: "Pedido recebido com a loja fechada",
      texto: `Recebemos seu pedido. ${fechado ? `A loja está fechada hoje (${fechado.motivo}).` : "A loja não abre na segunda-feira."} Os pedidos são verificados quando voltamos, ${quandoVolta}, e confirmamos pelo WhatsApp. A retirada é feita só no horário de funcionamento (${HORARIO_TEXTO}).`,
      proximoDiaUtil: volta.nome,
    };
  }

  if (fimDeSemana) {
    return {
      tipo: "fim-de-semana",
      titulo: "Pedido recebido no fim de semana",
      texto:
        "Pedidos feitos no sábado ou no domingo são verificados na segunda-feira de manhã.",
      proximoDiaUtil: NOMES_DIA_LONGO[volta.dia],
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
  const proximo = hoje ? "hoje" : volta.nome;
  const complemento = hoje ? "" : ` Seu pedido será verificado ${quandoVolta} de manhã.`;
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

/** `instante` é o momento em que a loja clica em "Confirmar" (serve para dizer "hoje" ou "amanhã"). */
export function mensagemConfirmar(pedido: Pedido, linkAcompanhar: string, instante: Date = new Date()): string {
  const n = unidadesDoPedido(pedido);
  let separar = "e já começamos a separar";
  if (pedido.retirada) {
    const quando = descreverRetirada(pedido.retirada.data, instante);
    separar += ` para a retirada ${quando === "hoje" || quando === "amanhã" ? quando : `na ${quando}`}`;
  }
  return `Olá, ${primeiroNome(pedido.cliente.nome)}! Aqui é da Multsystems. Confirmamos o seu pedido ${pedido.codigo} (${n} ${n === 1 ? "item" : "itens"}, ${formatarPreco(pedido.total)}) ${separar}. Avisamos por aqui assim que estiver pronto para retirar. O pagamento é feito na loja, na retirada (Pix, dinheiro ou cartão em até 3x sem juros, parcela mínima de R$ 30). Acompanhe: ${linkAcompanhar}`;
}

/**
 * `instante` é o momento em que a loja clica em "Pronto". Com retirada marcada para depois de hoje, a mensagem diz o
 * dia. Hoje (ou já passou, ou sem data): fora do horário, ela diz quando pode retirar.
 */
export function mensagemPronto(pedido: Pedido, instante: Date = new Date()): string {
  const nome = primeiroNome(pedido.cliente.nome);
  if (pedido.retirada && pedido.retirada.data > hojeEmBrasilia(instante)) {
    return `Olá, ${nome}! Seu pedido ${pedido.codigo} está pronto. A retirada está marcada para ${rotulosDaData(pedido.retirada.data).rotuloLongo}, ${FAIXA_RETIRADA}, na R. Campos Sales, 508, Centro de Itatiba. O pagamento é feito na retirada.`;
  }
  const abertura = proximaAberturaDaRetirada(instante);
  const base = `Olá, ${nome}! Seu pedido ${pedido.codigo} está pronto para retirada na Multsystems: R. Campos Sales, 508, Centro de Itatiba. Horário: ${HORARIO_TEXTO}. O pagamento é feito na retirada.`;
  return `${base}${abertura ? ` Pode retirar a partir de ${abertura}.` : ""} Até já!`;
}

export function mensagemCancelar(pedido: Pedido, motivo?: string): string {
  const razao = motivo?.trim().replace(/[.\s]+$/, "");
  return `Olá, ${primeiroNome(pedido.cliente.nome)}. Infelizmente não conseguimos atender o pedido ${pedido.codigo}${razao ? `: ${razao}` : ""}. Se quiser, respondemos por aqui com uma alternativa.`;
}

/** A mensagem de cada estado que avisa o cliente (retirado não tem). `link` é o da página /pedido/id. */
export function mensagemDoEstado(pedido: Pedido, status: StatusPedido, link: string, instante: Date = new Date(), motivo?: string): string | null {
  if (status === "confirmado") return mensagemConfirmar(pedido, link, instante);
  if (status === "pronto") return mensagemPronto(pedido, instante);
  if (status === "cancelado") return mensagemCancelar(pedido, motivo ?? pedido.motivoCancelamento);
  return null;
}

/** Tipo do evento enviado ao BotConversa para cada estado que avisa o cliente. */
export const TIPO_EVENTO_CLIENTE = {
  confirmado: "retirada_confirmada",
  pronto: "retirada_pronta",
  cancelado: "retirada_cancelada",
} as const;

/** O que mudou numa edição, em uma linha ("Quantidade de Mouse: 2 → 1; dia: 25/11 → 26/11"), para o histórico. */
export function resumirEdicao(
  antes: Pedido,
  depois: {
    itens?: { codigo: string; quantidade: number }[];
    retirada?: RetiradaPedido;
    observacao?: string;
    cliente?: { nome?: string; whatsapp?: string };
  },
): string {
  const partes: string[] = [];
  if (depois.itens) {
    for (const antigo of antes.itens) {
      const novo = depois.itens.find((i) => i.codigo === antigo.codigo);
      if (!novo) partes.push(`removido: ${antigo.nome}`);
      else if (novo.quantidade !== antigo.quantidade) partes.push(`Quantidade de ${antigo.nome}: ${antigo.quantidade} → ${novo.quantidade}`);
    }
  }
  if (depois.retirada && depois.retirada.data !== antes.retirada?.data) {
    partes.push(`dia: ${antes.retirada ? diaEMes(antes.retirada.data) : "sem dia"} → ${diaEMes(depois.retirada.data)}`);
  }
  if (depois.observacao !== undefined && depois.observacao.trim() !== (antes.observacao ?? "")) partes.push("observação alterada");
  if (depois.cliente?.nome && depois.cliente.nome !== antes.cliente.nome) partes.push(`nome: ${antes.cliente.nome} → ${depois.cliente.nome}`);
  if (depois.cliente?.whatsapp && depois.cliente.whatsapp !== antes.cliente.whatsapp) partes.push("WhatsApp alterado");
  return partes.join("; ").slice(0, 500);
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
