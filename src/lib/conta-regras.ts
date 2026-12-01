/*
 * Regras da conta do cliente que valem no navegador e no servidor: senha, número, código de recuperação e os tipos
 * que podem ir para o navegador. Puro (sem React, sem servidor), então serve para os formulários e para os testes.
 */

/** O que o navegador pode saber da conta: nunca hash, nunca versão da senha. */
export type ContaCliente = {
  nome: string;
  /** Só dígitos, com 55 (ex.: 5511988880001). */
  whatsapp: string;
  verificada: boolean;
  /** Quando o código de recuperação atual foi criado (ISO). */
  recuperacaoCriadaEm: string;
  /** Pedido de verificação em aberto (V-1234), para a tela mostrar o botão do WhatsApp de novo. */
  verificacaoPendente?: { numero: string };
};

export const SENHA_MINIMA = 6;
/** Limite só para o scrypt não virar um jeito de pesar o servidor com textos enormes. */
export const SENHA_MAXIMA = 200;

export const MENSAGEM_SENHA_CURTA = `A senha precisa ter ${SENHA_MINIMA} ou mais caracteres.`;
export const MENSAGEM_SENHAS_DIFERENTES = "As senhas não são iguais.";

/** Regras da senha nova: 6 ou mais caracteres e a confirmação igual. Nenhuma outra regra. */
export function validarSenhaNova(senha: string, confirmacao: string): { senha?: string; confirmar?: string } {
  if (senha.length < SENHA_MINIMA) return { senha: MENSAGEM_SENHA_CURTA };
  if (senha.length > SENHA_MAXIMA) return { senha: `A senha pode ter no máximo ${SENHA_MAXIMA} caracteres.` };
  if (senha !== confirmacao) return { confirmar: MENSAGEM_SENHAS_DIFERENTES };
  return {};
}

/** Quantidade de dígitos de um WhatsApp com DDD (10 ou 11), sem o 55 de país. */
export function whatsappValido(bruto: string): boolean {
  const d = bruto.replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return true;
  return d.length === 10 || d.length === 11;
}

/** "(19) 99999-8888" -> "5519999998888". Já com 55 na frente (12 ou 13 dígitos), fica como está. */
export function digitosDoWhatsapp(bruto: string): string {
  const d = bruto.replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  return `55${d}`;
}

/** "5511988880001" -> "(11) 98888-0001". */
export function formatarWhatsapp(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  const local = d.startsWith("55") && (d.length === 12 || d.length === 13) ? d.slice(2) : d;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return digitos;
}

// ---------- Código de recuperação ----------

/** Alfabeto sem confusão: nada de 0/O nem de 1/I/L. */
export const ALFABETO_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Aceita o código sem diferença de maiúsculas e com ou sem os hífens ("mult-abcd-2345", "MULTABCD2345" ou só
 * "ABCD2345") e devolve o formato de guardar, `MULT-XXXX-XXXX`. Texto que não tem cara de código devolve null.
 */
export function normalizarCodigoRecuperacao(texto: string): string | null {
  const limpo = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  let corpo: string;
  if (limpo.length === 12 && limpo.startsWith("MULT")) corpo = limpo.slice(4);
  else if (limpo.length === 8) corpo = limpo;
  else return null;
  if ([...corpo].some((c) => !ALFABETO_CODIGO.includes(c))) return null;
  return `MULT-${corpo.slice(0, 4)}-${corpo.slice(4)}`;
}

/** Só aceita caminhos internos conhecidos como destino depois de entrar (evita redirecionar para fora do site). */
export function destinoSeguro(proximo: string | null | undefined, padrao = "/meus-pedidos"): string {
  return proximo === "/meus-pedidos" || proximo === "/carrinho" || proximo === "/carrinho/retirada" || proximo === "/conta" ? proximo : padrao;
}
