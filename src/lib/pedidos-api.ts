/*
 * Chamadas ao backend dos pedidos de retirada (Discloud). SÓ SERVIDOR: o token nunca pode ir para o navegador,
 * então este arquivo só é importado por route handlers, server actions e páginas do servidor.
 * (O pacote "server-only" não está instalado neste projeto; por isso a regra fica aqui, escrita.)
 *
 * Variáveis de ambiente:
 *   PEDIDOS_API_URL    endereço do backend, ex.: https://multsystems.discloud.app
 *   PEDIDOS_API_TOKEN  o mesmo valor de SITE_API_TOKEN no backend
 */
import { idValido } from "@/lib/id-pedido";
import type { Pedido, RetiradaPedido, StatusPedido, TipoAviso, ViaMensagem } from "@/lib/retirada";

const LIMITE_MS = 8000;

/** Falha ao falar com o backend. `status` é o código HTTP quando houve resposta (0 = sem resposta). */
export class ErroPedidosApi extends Error {
  constructor(
    public readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** Sem as duas variáveis, a retirada fica indisponível (a rota responde 503). */
export function retiradaConfigurada() {
  return Boolean(process.env.PEDIDOS_API_URL?.trim() && process.env.PEDIDOS_API_TOKEN?.trim());
}

export { idValido };

/** Chamada genérica ao backend (usada também por `contas-api.ts`). Só servidor. */
export async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const base = process.env.PEDIDOS_API_URL?.trim().replace(/\/$/, "");
  const token = process.env.PEDIDOS_API_TOKEN?.trim();
  if (!base || !token) throw new ErroPedidosApi(503, "Retirada não configurada");

  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), LIMITE_MS);
  try {
    const r = await fetch(`${base}/api${caminho}`, {
      ...init,
      cache: "no-store",
      signal: controle.signal,
      headers: { "Content-Type": "application/json", "X-Site-Token": token, ...init.headers },
    });
    const corpo = (await r.json().catch(() => null)) as { data?: T; error?: string } | null;
    if (!r.ok) throw new ErroPedidosApi(r.status, corpo?.error ?? `Erro ${r.status}`);
    return corpo?.data as T;
  } catch (erro) {
    if (erro instanceof ErroPedidosApi) throw erro;
    throw new ErroPedidosApi(0, "Sem resposta do servidor de pedidos");
  } finally {
    clearTimeout(limite);
  }
}

export type NovoPedido = {
  cliente: { nome: string; whatsapp: string; email?: string };
  itens: { codigo: string; nome: string; quantidade: number; preco: number }[];
  observacao?: string;
  aviso: TipoAviso;
  retirada?: RetiradaPedido;
  /** Conta do cliente, quando o pedido sai com ela conectada. */
  contaId?: string;
};

export const criarPedido = (novo: NovoPedido) => chamar<Pedido>("/pedidos", { method: "POST", body: JSON.stringify(novo) });

/**
 * Lista os pedidos, mais novos primeiro. Com `dono`, só os de uma conta: os ligados a `contaId` OU feitos com o
 * `whatsapp` (só dígitos, com 55). Quem chama decide se o número pode ser usado (só para conta verificada).
 */
export function listarPedidos(status?: StatusPedido, dono?: { contaId?: string; whatsapp?: string }) {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  if (dono?.contaId) p.set("contaId", dono.contaId);
  if (dono?.whatsapp) p.set("whatsapp", dono.whatsapp);
  const consulta = p.toString();
  return chamar<Pedido[]>(`/pedidos${consulta ? `?${consulta}` : ""}`);
}

/** Devolve null se o pedido não existe (ou se o id não tem o formato certo). */
export async function buscarPedido(id: string): Promise<Pedido | null> {
  if (!idValido(id)) return null;
  try {
    return await chamar<Pedido>(`/pedidos/${id}`);
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 404) return null;
    throw erro;
  }
}

export const mudarStatusDoPedido = (id: string, status: StatusPedido, motivo?: string, via?: ViaMensagem) =>
  chamar<Pedido>(`/pedidos/${id}`, { method: "PATCH", body: JSON.stringify({ status, ...(motivo ? { motivo } : {}), ...(via ? { via } : {}) }) });

/** Edição do pedido (PUT). O backend confere o estado (409), os itens (400), recalcula o total e grava no histórico. */
export type EdicaoDoPedido = {
  por: "cliente" | "loja";
  resumo: string;
  itens?: { codigo: string; quantidade: number }[];
  retirada?: RetiradaPedido;
  observacao?: string;
  cliente?: { nome?: string; whatsapp?: string };
};

export const editarPedidoNoBackend = (id: string, edicao: EdicaoDoPedido) =>
  chamar<Pedido>(`/pedidos/${id}`, { method: "PUT", body: JSON.stringify(edicao) });
