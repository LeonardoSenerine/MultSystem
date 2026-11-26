"use server";

import { revalidatePath } from "next/cache";
import { resolverPendencia } from "@/lib/contas-api";
import { exigirPainel } from "@/lib/painel-auth";
import { ErroPedidosApi } from "@/lib/pedidos-api";

export type ResultadoConta = { ok: true } | { ok: false; erro: string };

const ID = /^[0-9a-f]{32}$/;
const NUMERO = /^[TV]-\d{4}$/;

type Acao = "troca/aprovar" | "troca/recusar" | "verificacao/confirmar" | "verificacao/recusar";

/**
 * Aprova, recusa ou confirma um pedido da aba "Contas" do painel (sempre com `exigirPainel()`). O número do pedido
 * vai junto: a loja só decide sobre o pedido que está vendo, não sobre outro que tenha aparecido depois.
 */
async function decidir(contaId: string, numero: string, acao: Acao): Promise<ResultadoConta> {
  await exigirPainel();
  if (!ID.test(contaId) || !NUMERO.test(numero)) return { ok: false, erro: "Pedido inválido." };
  try {
    await resolverPendencia(contaId, acao, numero);
    revalidatePath("/painel/contas");
    return { ok: true };
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && (erro.status === 404 || erro.status === 409)) {
      revalidatePath("/painel/contas");
      return { ok: false, erro: "Este pedido já foi resolvido ou expirou. A lista foi atualizada." };
    }
    console.error("[painel] falha ao resolver o pedido da conta", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : "erro inesperado");
    return { ok: false, erro: "Não foi possível falar com o servidor agora. Tente de novo." };
  }
}

/** "Aprovar" a troca de senha: a senha pendente passa a valer, a versão sobe e a conta fica verificada. */
export async function aprovarTrocaDaConta(contaId: string, numero: string): Promise<ResultadoConta> {
  return decidir(contaId, numero, "troca/aprovar");
}
export async function recusarTrocaDaConta(contaId: string, numero: string): Promise<ResultadoConta> {
  return decidir(contaId, numero, "troca/recusar");
}
/** "Confirmar conta": a conta fica verificada e passa a ver todos os pedidos do número. */
export async function confirmarContaDaLoja(contaId: string, numero: string): Promise<ResultadoConta> {
  return decidir(contaId, numero, "verificacao/confirmar");
}
export async function recusarVerificacaoDaConta(contaId: string, numero: string): Promise<ResultadoConta> {
  return decidir(contaId, numero, "verificacao/recusar");
}
