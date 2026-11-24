/*
 * Histórico do painel da loja: busca, filtro por período, agrupamento por dia, soma e paginação sobre a lista de
 * pedidos que vem do backend. Tudo puro (sem React, sem servidor): roda no Next e nos testes.
 */
import { diaDeBrasilia, rotuloDoDia } from "@/lib/historico-pedido";
import { hojeEmBrasilia, rotulosDaData, somarDias, type Pedido } from "@/lib/retirada";
import { normalizar } from "@/lib/formato";

export type Periodo = "hoje" | "7" | "30" | "tudo";

export const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: "hoje", rotulo: "Hoje" },
  { valor: "7", rotulo: "7 dias" },
  { valor: "30", rotulo: "30 dias" },
  { valor: "tudo", rotulo: "Tudo" },
];

/** O período padrão das abas Retirados e Cancelados. */
export const PERIODO_PADRAO: Periodo = "30";

/** Quantos pedidos aparecem por vez (e a cada "Carregar mais"). */
export const POR_PAGINA = 50;

/** Lê o `?periodo=`; qualquer coisa fora da lista vira o padrão. */
export function lerPeriodo(valor: unknown): Periodo {
  return PERIODOS.some((p) => p.valor === valor) ? (valor as Periodo) : PERIODO_PADRAO;
}

/** Lê o `?mais=` (1, 2, 3…): quantas "páginas" mostrar. */
export function lerPaginas(valor: unknown): number {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 200 ? n : 1;
}

/** Quando o pedido chegou à etapa em que está: a última entrada do histórico com esse status (edições não contam). */
export function dataDaEtapa(pedido: Pick<Pedido, "status" | "historico" | "atualizadoEm">): string {
  for (let i = pedido.historico.length - 1; i >= 0; i--) {
    const h = pedido.historico[i];
    if (h.status === pedido.status && !h.evento) return h.em;
  }
  return pedido.atualizadoEm;
}

/**
 * Busca em todas as etapas. O código aceita "1004", "r-1004" e qualquer caixa; o telefone casa pelos dígitos (pelo
 * menos 4); o nome casa sem acento e sem diferença de maiúsculas. Busca vazia devolve a lista inteira.
 */
export function buscarPedidos(pedidos: Pedido[], busca: string): Pedido[] {
  const q = busca.trim();
  if (!q) return pedidos;
  const texto = normalizar(q);
  const digitos = q.replace(/\D/g, "");
  const formaDeCodigo = /^r-?\d+$/i.test(q);
  const numeroDoCodigo = formaDeCodigo ? q.replace(/^r-?/i, "") : /^\d+$/.test(q) ? q : "";

  return pedidos.filter((p) => {
    if (numeroDoCodigo && p.codigo.replace(/\D/g, "").includes(numeroDoCodigo)) return true;
    if (formaDeCodigo) return false;
    if (digitos.length >= 4 && p.cliente.whatsapp.replace(/\D/g, "").includes(digitos)) return true;
    return normalizar(p.cliente.nome).includes(texto);
  });
}

/** Primeiro dia (inclusive) do período, em Brasília; null = sem limite. "7 dias" e "30 dias" contam hoje. */
function inicioDoPeriodo(periodo: Periodo, agora: Date): string | null {
  const hoje = hojeEmBrasilia(agora);
  if (periodo === "hoje") return hoje;
  if (periodo === "7") return somarDias(hoje, -6);
  if (periodo === "30") return somarDias(hoje, -29);
  return null;
}

/** Fica com os pedidos cuja etapa atual foi alcançada dentro do período. */
export function filtrarPorPeriodo(pedidos: Pedido[], periodo: Periodo, agora: Date): Pedido[] {
  const inicio = inicioDoPeriodo(periodo, agora);
  if (!inicio) return pedidos;
  return pedidos.filter((p) => diaDeBrasilia(dataDaEtapa(p)) >= inicio);
}

/** Do mais recente para o mais antigo, pela data em que chegou à etapa atual. */
export const maisRecentesPrimeiro = (pedidos: Pedido[]) => [...pedidos].sort((a, b) => dataDaEtapa(b).localeCompare(dataDaEtapa(a)));

/** Soma em reais sem sobra de centavos de ponto flutuante. */
export const somarTotal = (pedidos: Pick<Pedido, "total">[]) => Math.round(pedidos.reduce((s, p) => s + p.total, 0) * 100) / 100;

export type GrupoDoDia = {
  data: string;
  /** "Hoje", "Ontem" ou "seg, 23/11" */
  rotulo: string;
  /** Sempre a data curta ("seg, 23/11"), para o cabeçalho do painel. */
  rotuloData: string;
  pedidos: Pedido[];
  total: number;
};

/** Agrupa por dia (pela data da etapa), do dia mais recente ao mais antigo, com a soma de cada dia. */
export function agruparPedidosPorDia(pedidos: Pedido[], agora: Date): GrupoDoDia[] {
  const grupos: GrupoDoDia[] = [];
  for (const p of maisRecentesPrimeiro(pedidos)) {
    const data = diaDeBrasilia(dataDaEtapa(p));
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.data === data) ultimo.pedidos.push(p);
    else grupos.push({ data, rotulo: rotuloDoDia(data, agora), rotuloData: rotulosDaData(data).rotulo, pedidos: [p], total: 0 });
  }
  for (const g of grupos) g.total = somarTotal(g.pedidos);
  return grupos;
}

/** Os `pagina * POR_PAGINA` primeiros e quantos ficam de fora. */
export function paginar<T>(lista: T[], paginas: number): { visiveis: T[]; restantes: number } {
  const limite = Math.max(1, paginas) * POR_PAGINA;
  return { visiveis: lista.slice(0, limite), restantes: Math.max(0, lista.length - limite) };
}
