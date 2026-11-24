"use client";

/*
 * "Meus pedidos": a lista dos pedidos de retirada feitos (ou abertos pelo link) neste aparelho, guardada no
 * localStorage, sem login. Guarda só { id, codigo, criadoEm }; o resto vem do servidor a cada visita.
 * As funções de lista são puras (testáveis); a leitura e a gravação seguem o padrão de `cadastro.ts` (try/catch,
 * e o aviso para os componentes pelo useSyncExternalStore).
 */
import { criarLoja } from "@/lib/loja-local";
import { idValido } from "@/lib/id-pedido";

export type PedidoSalvo = { id: string; codigo: string; criadoEm: string };

/** Quantos pedidos a lista guarda. */
export const MAXIMO_NA_LISTA = 30;

/** Mais novos primeiro, sem repetir o id, no máximo MAXIMO_NA_LISTA. */
function organizar(lista: PedidoSalvo[]): PedidoSalvo[] {
  const vistos = new Set<string>();
  return [...lista]
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    .filter((p) => (vistos.has(p.id) ? false : (vistos.add(p.id), true)))
    .slice(0, MAXIMO_NA_LISTA);
}

/** Devolve a lista com o pedido incluído (o mesmo objeto de antes se nada mudou). */
export function incluirNaLista(lista: PedidoSalvo[], novo: PedidoSalvo): PedidoSalvo[] {
  if (lista.some((p) => p.id === novo.id && p.codigo === novo.codigo)) return lista;
  return organizar([novo, ...lista.filter((p) => p.id !== novo.id)]);
}

export function tirarDaLista(lista: PedidoSalvo[], ids: string[]): PedidoSalvo[] {
  const fora = new Set(ids);
  return lista.some((p) => fora.has(p.id)) ? lista.filter((p) => !fora.has(p.id)) : lista;
}

const VAZIA: PedidoSalvo[] = [];

const loja = criarLoja<PedidoSalvo[]>("meus-pedidos", VAZIA, (bruto) => {
  if (!Array.isArray(bruto)) return VAZIA;
  const validos = bruto.filter(
    (p): p is PedidoSalvo =>
      Boolean(p) && typeof p.id === "string" && idValido(p.id) && typeof p.codigo === "string" && typeof p.criadoEm === "string",
  );
  return organizar(validos);
});

/** A lista (vazia no servidor e na primeira pintura); atualiza quando o pedido entra ou sai. */
export const useMeusPedidos = loja.usar;

/** Guarda o pedido na lista deste aparelho. Não regrava se ele já estava lá. */
export function registrarPedido(pedido: PedidoSalvo) {
  const atual = loja.atual();
  const nova = incluirNaLista(atual, pedido);
  if (nova !== atual) loja.salvar(nova);
}

export function tirarPedidos(ids: string[]) {
  const atual = loja.atual();
  const nova = tirarDaLista(atual, ids);
  if (nova !== atual) loja.salvar(nova);
}

/** A lista de agora, fora do React (para o carregamento periódico). */
export const listaAtual = () => loja.atual();
