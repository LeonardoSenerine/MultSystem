/*
 * Segurança da conta do cliente: hash de senha (scrypt com sal por senha), comparação em tempo constante, código de
 * recuperação e cookie de sessão assinado. Só servidor, sem dependência do Next (por isso é fácil de testar).
 * NUNCA registre em log a senha, o hash nem o código de recuperação.
 */
import crypto from "node:crypto";
import { ALFABETO_CODIGO } from "@/lib/conta-regras";

// ---------- Hash de senha ----------

const N = 16384;
const R = 8;
const P = 1;
const TAMANHO = 64;

function derivar(senha: string, sal: Buffer, n: number, r: number, p: number, tamanho: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // maxmem folgado para o custo escolhido (128 * N * r bytes é o mínimo).
    crypto.scrypt(senha, sal, tamanho, { N: n, r, p, maxmem: 128 * n * r * 2 + 1024 * 1024 }, (erro, chave) => (erro ? reject(erro) : resolve(chave)));
  });
}

/** `scrypt$N$r$p$sal$hash` (sal e hash em base64url). O sal é novo a cada senha. */
export async function hashDaSenha(senha: string): Promise<string> {
  const sal = crypto.randomBytes(16);
  const chave = await derivar(senha, sal, N, R, P, TAMANHO);
  return `scrypt$${N}$${R}$${P}$${sal.toString("base64url")}$${chave.toString("base64url")}`;
}

/** Compara a senha com o hash guardado em tempo constante. Hash estranho ou ausente nunca confere. */
export async function senhaConfereComHash(senha: string, hash: string | undefined | null): Promise<boolean> {
  if (!hash) return false;
  const partes = hash.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;
  const [n, r, p] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  if (![n, r, p].every((v) => Number.isInteger(v) && v > 0) || n > 1 << 20) return false;
  try {
    const sal = Buffer.from(partes[4], "base64url");
    const esperado = Buffer.from(partes[5], "base64url");
    if (esperado.length === 0) return false;
    const obtido = await derivar(senha, sal, n, r, p, esperado.length);
    return crypto.timingSafeEqual(obtido, esperado);
  } catch {
    return false;
  }
}

let hashFalso: Promise<string> | null = null;

/** Gasta o mesmo tempo de uma conferência de verdade (para quem tenta um número sem conta não se diferenciar pelo tempo). */
export async function conferirContraNada(senha: string): Promise<false> {
  hashFalso ??= hashDaSenha(crypto.randomBytes(8).toString("hex"));
  await senhaConfereComHash(senha, await hashFalso);
  return false;
}

// ---------- Código de recuperação ----------

/** `MULT-XXXX-XXXX`: 8 caracteres aleatórios do alfabeto sem confusão, sorteados com crypto.randomInt. */
export function gerarCodigoRecuperacao(): string {
  let corpo = "";
  for (let i = 0; i < 8; i++) corpo += ALFABETO_CODIGO[crypto.randomInt(ALFABETO_CODIGO.length)];
  return `MULT-${corpo.slice(0, 4)}-${corpo.slice(4)}`;
}

// ---------- Cookie de sessão ----------

/** O cookie `conta` vale 30 dias. */
export const DURACAO_SESSAO_MS = 30 * 24 * 60 * 60 * 1000;

const assinar = (texto: string, segredo: string) => crypto.createHmac("sha256", segredo).update(texto).digest("base64url");

/** Valor do cookie: `id.versao.expira.assinatura` (HMAC-SHA256 de CONTA_SEGREDO sobre `id.versao.expira`). */
export function montarCookieConta(id: string, versaoSenha: number, segredo: string, agora = Date.now()): { valor: string; expiraEm: Date } {
  const expira = agora + DURACAO_SESSAO_MS;
  const corpo = `${id}.${versaoSenha}.${expira}`;
  return { valor: `${corpo}.${assinar(corpo, segredo)}`, expiraEm: new Date(expira) };
}

/** Confere assinatura e validade. Devolve o id e a versão da senha que a sessão levava, ou null. */
export function lerCookieConta(valor: string | undefined, segredo: string | undefined, agora = Date.now()): { id: string; versaoSenha: number } | null {
  if (!valor || !segredo) return null;
  const partes = valor.split(".");
  if (partes.length !== 4) return null;
  const [id, versao, expira, assinatura] = partes;
  if (!/^[0-9a-f]{32}$/.test(id) || !/^\d{1,9}$/.test(versao) || !/^\d+$/.test(expira)) return null;
  if (Number(expira) < agora) return null;
  const esperada = Buffer.from(assinar(`${id}.${versao}.${expira}`, segredo));
  const recebida = Buffer.from(assinatura);
  if (esperada.length !== recebida.length || !crypto.timingSafeEqual(esperada, recebida)) return null;
  return { id, versaoSenha: Number(versao) };
}

/** Compara dois textos em tempo constante (compara os hashes, que têm o mesmo tamanho). */
export function textosIguais(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
