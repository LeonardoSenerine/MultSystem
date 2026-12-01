/*
 * Regras do formulário do pedido de retirada (página /carrinho/retirada): máscara do telefone e validação que
 * libera ou trava o botão "Enviar pedido". Funções puras, sem React, para testar sem navegador.
 */
import { whatsappValido } from "@/lib/conta-regras";

export type CampoRetirada = "nome" | "whatsapp" | "email" | "retirada" | "aceite";

export const MENSAGENS_RETIRADA: Record<CampoRetirada, string> = {
  nome: "Informe seu nome.",
  whatsapp: "Informe o WhatsApp com DDD.",
  email: "Informe um e-mail válido ou deixe em branco.",
  retirada: "Escolha o dia da retirada.",
  aceite: "Marque a autorização para enviar o pedido.",
};

/** Como cada pendência aparece na frase "Para enviar, falta: …". */
const ROTULO_FALTANDO: Record<CampoRetirada, string> = {
  nome: "seu nome",
  whatsapp: "o WhatsApp com DDD",
  email: "um e-mail válido (ou deixe em branco)",
  retirada: "o dia da retirada",
  aceite: "a autorização para falarmos pelo WhatsApp",
};

/** Ordem em que as pendências aparecem (a mesma da tela). */
const ORDEM: CampoRetirada[] = ["nome", "whatsapp", "email", "retirada", "aceite"];

export const emailValido = (valor: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim());

/**
 * "+55 18 99730-7852" ou "5518997307852" → "(18) 99730-7852". Aceita o que o navegador preenche sozinho
 * (com +55, com espaços): tira o 55 de país quando sobram 12 ou 13 dígitos e limita a 11 dígitos.
 */
export function formatarTelefoneDigitado(bruto: string): string {
  let n = bruto.replace(/\D/g, "");
  if (n.startsWith("55") && n.length >= 12) n = n.slice(2);
  n = n.slice(0, 11);
  if (n.length === 0) return "";
  if (n.length <= 2) return `(${n}`;
  const corte = n.length > 10 ? 7 : 6;
  return `(${n.slice(0, 2)}) ${n.slice(2, corte)}${n.length > corte ? `-${n.slice(corte)}` : ""}`;
}

export type DadosRetirada = {
  nome: string;
  whatsapp: string;
  email: string;
  /** Marcou a autorização para a loja falar pelo WhatsApp. */
  aceite: boolean;
  /** Há um dia de retirada válido escolhido (ou o "próximo dia útil" já calculado). */
  diaOk: boolean;
  /** Conectado na conta: nome e WhatsApp são os da conta e já valem. */
  comConta: boolean;
};

export type ResultadoRetirada = {
  erros: Partial<Record<CampoRetirada, string>>;
  /** Pendências em palavras, na ordem da tela: ["seu nome", "o dia da retirada"]. */
  faltando: string[];
  valido: boolean;
};

/** Confere os campos obrigatórios. O botão só libera com `valido` verdadeiro. */
export function validarRetirada(d: DadosRetirada): ResultadoRetirada {
  const erros: Partial<Record<CampoRetirada, string>> = {};
  if (!d.comConta && d.nome.trim().length < 2) erros.nome = MENSAGENS_RETIRADA.nome;
  if (!d.comConta && !whatsappValido(d.whatsapp)) erros.whatsapp = MENSAGENS_RETIRADA.whatsapp;
  if (d.email.trim() && !emailValido(d.email)) erros.email = MENSAGENS_RETIRADA.email;
  if (!d.diaOk) erros.retirada = MENSAGENS_RETIRADA.retirada;
  if (!d.aceite) erros.aceite = MENSAGENS_RETIRADA.aceite;
  const faltando = ORDEM.filter((c) => erros[c]).map((c) => ROTULO_FALTANDO[c]);
  return { erros, faltando, valido: faltando.length === 0 };
}

/** "seu nome", "seu nome e o dia" ou "seu nome, o WhatsApp e o dia". */
export function listaEmPalavras(itens: string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

// ---------- Rascunho (não perder o que já foi digitado) ----------

/** O que fica guardado até fechar a aba: tudo, menos a autorização (ela é sempre marcada de novo, de propósito). */
export type RascunhoRetirada = {
  nome: string;
  whatsapp: string;
  email: string;
  observacao: string;
  escolha: { tipo: "proximo-dia-util" | "escolhido"; data: string };
};

export const CHAVE_RASCUNHO = "multsystems:rascunho-retirada:v1";

/** Lê o rascunho (null se não há ou está estragado). Sempre com try/catch: o armazenamento pode estar bloqueado. */
export function lerRascunho(armazenamento: Pick<Storage, "getItem"> | null): RascunhoRetirada | null {
  try {
    const bruto = armazenamento?.getItem(CHAVE_RASCUNHO);
    if (!bruto) return null;
    const r = JSON.parse(bruto) as Partial<RascunhoRetirada>;
    const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const tipo = r.escolha?.tipo === "escolhido" ? "escolhido" : "proximo-dia-util";
    return {
      nome: texto(r.nome, 120),
      whatsapp: texto(r.whatsapp, 20),
      email: texto(r.email, 160),
      observacao: texto(r.observacao, 500),
      escolha: { tipo, data: tipo === "escolhido" && /^\d{4}-\d{2}-\d{2}$/.test(r.escolha?.data ?? "") ? (r.escolha!.data as string) : "" },
    };
  } catch {
    return null;
  }
}

export function guardarRascunho(armazenamento: Pick<Storage, "setItem"> | null, r: RascunhoRetirada) {
  try {
    armazenamento?.setItem(CHAVE_RASCUNHO, JSON.stringify(r));
  } catch {
    /* sem armazenamento: o formulário funciona do mesmo jeito, só não guarda o rascunho */
  }
}

export function apagarRascunho(armazenamento: Pick<Storage, "removeItem"> | null) {
  try {
    armazenamento?.removeItem(CHAVE_RASCUNHO);
  } catch {
    /* idem */
  }
}
