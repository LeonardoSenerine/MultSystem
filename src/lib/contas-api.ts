/*
 * Chamadas ao backend das contas (Discloud). SÓ SERVIDOR, como `pedidos-api.ts`, com o mesmo endereço e o mesmo
 * token (PEDIDOS_API_URL e PEDIDOS_API_TOKEN). O hash da senha é calculado AQUI no site (conta-seguranca.ts): o
 * backend só guarda e devolve o que recebe, então a senha em texto nunca sai do servidor do Next.
 * As funções que devolvem `ContaDoBackend` trazem os hashes: nada disso pode ir para o navegador (use `paraCliente`).
 */
import { ErroPedidosApi, chamar } from "@/lib/pedidos-api";
import type { ContaCliente } from "@/lib/conta-regras";

export type ContaDoBackend = {
  id: string;
  nome: string;
  /** Só dígitos, com 55. */
  whatsapp: string;
  senhaHash: string;
  versaoSenha: number;
  recuperacaoHash: string;
  recuperacaoCriadaEm: string;
  criadaEm: string;
  verificadaEm?: string;
  trocaPendente?: { numero: string; senhaHash: string; pedidaEm: string };
  verificacaoPendente?: { numero: string; pedidaEm: string };
};

/** A conta como o painel da loja vê: sem nenhum hash. */
export type ContaParaOPainel = Omit<ContaDoBackend, "senhaHash" | "recuperacaoHash" | "trocaPendente"> & {
  trocaPendente?: { numero: string; pedidaEm: string };
};

export type Pendencia = { tipo: "troca" | "verificacao"; numero: string; pedidaEm: string; conta: ContaParaOPainel };

/** O que o navegador pode receber da conta. */
export function paraCliente(c: Pick<ContaDoBackend, "nome" | "whatsapp" | "verificadaEm" | "recuperacaoCriadaEm" | "verificacaoPendente">): ContaCliente {
  return {
    nome: c.nome,
    whatsapp: c.whatsapp,
    verificada: Boolean(c.verificadaEm),
    recuperacaoCriadaEm: c.recuperacaoCriadaEm,
    ...(c.verificacaoPendente ? { verificacaoPendente: { numero: c.verificacaoPendente.numero } } : {}),
  };
}

async function ou404<T>(promessa: Promise<T>): Promise<T | null> {
  try {
    return await promessa;
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 404) return null;
    throw erro;
  }
}

const json = (corpo: unknown) => ({ method: "POST", body: JSON.stringify(corpo) });
const put = (corpo: unknown) => ({ method: "PUT", body: JSON.stringify(corpo) });

export const criarContaNoBackend = (nova: { nome: string; whatsapp: string; senhaHash: string; recuperacaoHash: string }) =>
  chamar<ContaDoBackend>("/contas", json(nova));

export const buscarContaPorWhatsapp = (whatsapp: string) => ou404(chamar<ContaDoBackend>(`/contas/por-whatsapp/${encodeURIComponent(whatsapp)}`));

export const buscarContaPorId = (id: string) => ou404(chamar<ContaDoBackend>(`/contas/${encodeURIComponent(id)}`));

export const trocarSenhaNoBackend = (id: string, dados: { senhaHash: string; versaoEsperada: number; recuperacaoHash?: string }) =>
  chamar<ContaDoBackend>(`/contas/${id}/senha`, put(dados));

export const trocarRecuperacaoNoBackend = (id: string, recuperacaoHash: string) => chamar<ContaDoBackend>(`/contas/${id}/recuperacao`, put({ recuperacaoHash }));

export const criarTrocaNoBackend = (id: string, senhaHash: string) => chamar<{ numero: string; pedidaEm: string }>(`/contas/${id}/troca`, json({ senhaHash }));

export const criarVerificacaoNoBackend = (id: string) => chamar<{ numero: string; pedidaEm: string }>(`/contas/${id}/verificacao`, json({}));

type Acao = "troca/aprovar" | "troca/recusar" | "verificacao/confirmar" | "verificacao/recusar";

/** Aprova, recusa ou confirma um pedido pendente. Com `numero`, só vale se for o pedido em aberto (409 se não for). */
export const resolverPendencia = (id: string, acao: Acao, numero?: string) =>
  chamar<{ ok: true }>(`/contas/${id}/${acao}`, json(numero ? { numero } : {}));

export const listarPendencias = () => chamar<Pendencia[]>("/contas/pendencias");

export const buscarPendencia = (numero: string) => ou404(chamar<Pendencia>(`/contas/pendencias/${encodeURIComponent(numero)}`));

export const buscarContas = (consulta: string) => chamar<ContaParaOPainel[]>(`/contas?q=${encodeURIComponent(consulta)}`);

/** Liga à conta os pedidos que ainda não têm conta e foram feitos com o mesmo WhatsApp dela. */
export const ligarPedidosNoBackend = (id: string, ids: string[]) => chamar<{ ligados: string[] }>(`/contas/${id}/ligar-pedidos`, json({ ids }));
