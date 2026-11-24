/*
 * Resumo público de um pedido, para "Meus pedidos": só o que o cliente precisa ver na lista. NUNCA inclui telefone,
 * e-mail nem nome. Puro: usado pela rota /api/meus-pedidos (servidor) e pela página (navegador).
 */
import { diaDeBrasilia } from "@/lib/historico-pedido";
import { diaEMes, rotulosDaData, situacaoDaRetirada, type Pedido, type RetiradaPedido, type StatusPedido } from "@/lib/retirada";

export type ResumoDoPedido = {
  id: string;
  codigo: string;
  status: StatusPedido;
  criadoEm: string;
  atualizadoEm: string;
  retirada?: RetiradaPedido;
  total: number;
  /** Soma das quantidades. */
  unidades: number;
  /** Nome do primeiro item. */
  primeiroItem: string;
  /** Quantas linhas de item o pedido tem ("e mais N itens" = itens - 1). */
  itens: number;
};

export function resumirPedido(p: Pedido): ResumoDoPedido {
  return {
    id: p.id,
    codigo: p.codigo,
    status: p.status,
    criadoEm: p.criadoEm,
    atualizadoEm: p.atualizadoEm,
    ...(p.retirada ? { retirada: { data: p.retirada.data, tipo: p.retirada.tipo } } : {}),
    total: p.total,
    unidades: p.itens.reduce((s, i) => s + i.quantidade, 0),
    primeiroItem: p.itens[0]?.nome ?? "",
    itens: p.itens.length,
  };
}

/** "Retirada: ter, 24/11", "Já pode retirar" ou, para pedidos encerrados, "Retirado em 24/11". */
export function textoDaRetiradaNaLista(r: Pick<ResumoDoPedido, "status" | "retirada" | "atualizadoEm">, agora: Date): string {
  if (r.status === "retirado" || r.status === "cancelado") {
    return `${r.status === "retirado" ? "Retirado" : "Cancelado"} em ${diaEMes(diaDeBrasilia(r.atualizadoEm))}`;
  }
  if (!r.retirada) return "Dia da retirada não informado";
  const { rotulo } = rotulosDaData(r.retirada.data);
  switch (situacaoDaRetirada(r.retirada.data, agora)) {
    case "hoje":
      return `Retirada: hoje, ${rotulo}`;
    case "amanha":
      return `Retirada: amanhã, ${rotulo}`;
    case "atrasado":
      return r.status === "pronto" ? "Já pode retirar" : `Retirada marcada para ${rotulo}: a loja combina a nova data`;
    default:
      return `Retirada: ${rotulo}`;
  }
}
