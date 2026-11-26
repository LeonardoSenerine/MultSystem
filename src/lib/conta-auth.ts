/*
 * Sessão da conta do cliente. Só servidor. O modelo é o de `painel-auth.ts` (cookie httpOnly assinado com HMAC),
 * mas sem misturar com ele: o cookie `conta` leva o id da conta e a `versaoSenha`, e vale 30 dias. Trocar a senha
 * sobe a versão no backend e derruba as sessões antigas (a conferência está em `contaDoCookie`).
 *
 * Junto vai o cookie `conta_ativa=1`, SEM httpOnly e sem nenhum dado: só avisa ao navegador que talvez haja uma
 * sessão, para ele não perguntar ao servidor em toda página de quem nunca entrou. Quem manda de verdade é o `conta`.
 *
 * Variável de ambiente: CONTA_SEGREDO (texto longo e aleatório que assina o cookie). Sem ela, não há login.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { lerCookieConta, montarCookieConta } from "@/lib/conta-seguranca";
import { buscarContaPorId, type ContaDoBackend } from "@/lib/contas-api";
import { retiradaConfigurada } from "@/lib/pedidos-api";

export const COOKIE_CONTA = "conta";
export const COOKIE_DICA = "conta_ativa";

export const segredoDaConta = () => process.env.CONTA_SEGREDO?.trim() || undefined;

/** As contas dependem do backend (mesmas variáveis dos pedidos) e do CONTA_SEGREDO. */
export const contasConfiguradas = () => retiradaConfigurada() && Boolean(segredoDaConta());

/** Confere o cookie e a versão da senha e devolve a conta (completa: SÓ para uso no servidor). */
export async function contaDoCookie(valor: string | undefined): Promise<ContaDoBackend | null> {
  const sessao = lerCookieConta(valor, segredoDaConta());
  if (!sessao || !contasConfiguradas()) return null;
  try {
    const conta = await buscarContaPorId(sessao.id);
    // A senha mudou depois que esta sessão começou: a sessão cai.
    if (!conta || conta.versaoSenha !== sessao.versaoSenha) return null;
    return conta;
  } catch (erro) {
    console.error("[conta] não foi possível conferir a sessão", erro instanceof Error ? erro.message : "erro");
    return null;
  }
}

/** Quem está conectado? Lê o cookie (só dentro de um <Suspense>, de uma action ou de uma rota). */
export async function contaAtual(): Promise<ContaDoBackend | null> {
  // A validade do cookie depende da hora de agora: só pode rodar no pedido do usuário, nunca na pré-renderização.
  await connection();
  return contaDoCookie((await cookies()).get(COOKIE_CONTA)?.value);
}

/** O mesmo de `contaAtual`, para Route Handlers (que já são sempre do pedido do usuário, sem `connection()`). */
export async function contaDaRota(): Promise<ContaDoBackend | null> {
  return contaDoCookie((await cookies()).get(COOKIE_CONTA)?.value);
}

/** Toda página e toda action da conta chamam isto: sem sessão válida, vai para o login. */
export async function exigirConta(): Promise<ContaDoBackend> {
  const conta = await contaAtual();
  if (!conta) redirect("/conta/entrar");
  return conta;
}

/** Grava (ou renova) a sessão da conta no navegador. Chame depois de entrar, criar a conta ou trocar a senha. */
export async function gravarSessao(conta: Pick<ContaDoBackend, "id" | "versaoSenha">): Promise<void> {
  const segredo = segredoDaConta();
  if (!segredo) throw new Error("CONTA_SEGREDO não definido");
  const { valor, expiraEm } = montarCookieConta(conta.id, conta.versaoSenha, segredo);
  const armazem = await cookies();
  const base = { secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires: expiraEm };
  armazem.set(COOKIE_CONTA, valor, { ...base, httpOnly: true });
  armazem.set(COOKIE_DICA, "1", { ...base, httpOnly: false });
}

export async function limparSessao(): Promise<void> {
  const armazem = await cookies();
  armazem.delete(COOKIE_CONTA);
  armazem.delete(COOKIE_DICA);
}
