/*
 * Acesso ao painel de pedidos (/painel): uma senha única da loja.
 * Só servidor. Se a senha estiver certa, grava o cookie `painel` (httpOnly) com `expira.assinatura`, onde a
 * assinatura é um HMAC-SHA256 da data de expiração com PAINEL_SEGREDO. Sem PAINEL_SENHA ou PAINEL_SEGREDO
 * o painel simplesmente não abre.
 */
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export const COOKIE_PAINEL = "painel";
const DURACAO_MS = 12 * 60 * 60 * 1000;

const assinar = (expira: string, segredo: string) => crypto.createHmac("sha256", segredo).update(expira).digest("base64url");

/** Compara a senha digitada com PAINEL_SENHA em tempo constante (compara os hashes, que têm o mesmo tamanho). */
export function senhaConfere(digitada: string): boolean {
  const certa = process.env.PAINEL_SENHA;
  if (!certa) return false;
  const a = crypto.createHash("sha256").update(digitada).digest();
  const b = crypto.createHash("sha256").update(certa).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Valor novo para o cookie, ou null se PAINEL_SEGREDO não existe. */
export function novoCookie(): { valor: string; expiraEm: Date } | null {
  const segredo = process.env.PAINEL_SEGREDO;
  if (!segredo) return null;
  const expira = Date.now() + DURACAO_MS;
  return { valor: `${expira}.${assinar(String(expira), segredo)}`, expiraEm: new Date(expira) };
}

export function cookieValido(valor: string | undefined): boolean {
  const segredo = process.env.PAINEL_SEGREDO;
  if (!valor || !segredo) return false;
  const [expira, assinatura, resto] = valor.split(".");
  if (!expira || !assinatura || resto !== undefined || !/^\d+$/.test(expira)) return false;
  if (Number(expira) < Date.now()) return false;
  const esperada = Buffer.from(assinar(expira, segredo));
  const recebida = Buffer.from(assinatura);
  return esperada.length === recebida.length && crypto.timingSafeEqual(esperada, recebida);
}

/** Quem está logado? Lê o cookie (só dentro de um <Suspense> ou de uma action). */
export async function painelLogado(): Promise<boolean> {
  // cookieValido compara com a hora de agora: só pode rodar no pedido do usuário, nunca na pré-renderização.
  await connection();
  return cookieValido((await cookies()).get(COOKIE_PAINEL)?.value);
}

/** Toda página e toda action do painel chamam isto: sem cookie válido, vai para o login. */
export async function exigirPainel(): Promise<void> {
  if (!(await painelLogado())) redirect("/painel/login");
}
