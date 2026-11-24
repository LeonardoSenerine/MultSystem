/*
 * Edição de pedido de retirada: monta o corpo do PUT do backend a partir do que o cliente (ou a loja) mandou.
 * Só servidor (usado pela rota de edição do cliente e pela Server Action do painel).
 */
import type { EdicaoDoPedido } from "@/lib/pedidos-api";
import { dataDeRetiradaValida, resumirEdicao, type Pedido, type RetiradaPedido } from "@/lib/retirada";

export type EntradaDeEdicao = {
  itens: { codigo: string; quantidade: number }[];
  retirada?: RetiradaPedido;
  observacao?: string;
  /** Só a loja. */
  cliente?: { nome?: string; whatsapp?: string };
};

export type ResultadoDaEdicao = { ok: true; edicao: EdicaoDoPedido } | { ok: false; erro: "data" | "itens" | "nada" };

/**
 * Compara a entrada com o pedido atual e devolve só o que mudou, mais o resumo para o histórico.
 * - A data só é conferida se mudou (um pedido de ontem pode manter o dia que já tinha);
 * - os itens precisam ser um subconjunto do pedido (o backend confere de novo);
 * - se nada mudou, devolve erro "nada".
 */
export function montarEdicao(atual: Pedido, entrada: EntradaDeEdicao, por: "cliente" | "loja", agora: Date = new Date()): ResultadoDaEdicao {
  const codigos = new Set(atual.itens.map((i) => i.codigo));
  if (entrada.itens.length < 1 || entrada.itens.some((i) => !codigos.has(i.codigo)) || new Set(entrada.itens.map((i) => i.codigo)).size !== entrada.itens.length) {
    return { ok: false, erro: "itens" };
  }

  const edicao: Omit<EdicaoDoPedido, "resumo"> = { por };

  const mudouItens =
    entrada.itens.length !== atual.itens.length || entrada.itens.some((i) => atual.itens.find((a) => a.codigo === i.codigo)?.quantidade !== i.quantidade);
  if (mudouItens) edicao.itens = entrada.itens;

  if (entrada.retirada && entrada.retirada.data !== atual.retirada?.data) {
    if (!dataDeRetiradaValida(entrada.retirada.data, agora)) return { ok: false, erro: "data" };
    edicao.retirada = entrada.retirada;
  }

  const observacao = entrada.observacao?.trim();
  if (observacao !== undefined && observacao !== (atual.observacao ?? "")) edicao.observacao = observacao;

  if (por === "loja" && entrada.cliente) {
    const nome = entrada.cliente.nome?.trim();
    const whatsapp = entrada.cliente.whatsapp?.trim();
    const cliente: { nome?: string; whatsapp?: string } = {};
    if (nome && nome !== atual.cliente.nome) cliente.nome = nome;
    if (whatsapp && whatsapp !== atual.cliente.whatsapp) cliente.whatsapp = whatsapp;
    if (cliente.nome || cliente.whatsapp) edicao.cliente = cliente;
  }

  const resumo = resumirEdicao(atual, edicao);
  if (!resumo) return { ok: false, erro: "nada" };
  return { ok: true, edicao: { ...edicao, resumo } };
}
