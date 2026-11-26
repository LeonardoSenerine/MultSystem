"use server";

/*
 * Ações do servidor da conta do cliente: criar, entrar, sair, alterar a senha, código de recuperação, "esqueci a
 * senha" (pelo código ou pela confirmação no WhatsApp) e "trazer meus pedidos antigos".
 * Proteções (em memória, veja `limite.ts`): login 5 erros por número e 20 por IP a cada 15 min, com 1 s de espera
 * a cada erro; cadastro 5 por IP por hora; pedido de troca 3 por número por dia; código de recuperação 5 erros por
 * número a cada 15 min. Nada aqui grava em log a senha, o hash nem o código de recuperação.
 */
import crypto from "node:crypto";
import { headers } from "next/headers";
import { contaAtual, contasConfiguradas, gravarSessao, limparSessao } from "@/lib/conta-auth";
import {
  digitosDoWhatsapp,
  normalizarCodigoRecuperacao,
  validarSenhaNova,
  whatsappValido,
  type ContaCliente,
} from "@/lib/conta-regras";
import { conferirContraNada, gerarCodigoRecuperacao, hashDaSenha, senhaConfereComHash } from "@/lib/conta-seguranca";
import {
  buscarContaPorWhatsapp,
  criarContaNoBackend,
  criarTrocaNoBackend,
  criarVerificacaoNoBackend,
  ligarPedidosNoBackend,
  paraCliente,
  trocarRecuperacaoNoBackend,
  trocarSenhaNoBackend,
} from "@/lib/contas-api";
import { criarLimitador, esperar } from "@/lib/limite";
import { ErroPedidosApi, idValido } from "@/lib/pedidos-api";

const MINUTO = 60_000;
const loginPorNumero = criarLimitador("login-numero", 15 * MINUTO, 5);
const loginPorIp = criarLimitador("login-ip", 15 * MINUTO, 20);
const cadastroPorIp = criarLimitador("cadastro-ip", 60 * MINUTO, 5);
const trocaPorNumero = criarLimitador("troca-numero", 24 * 60 * MINUTO, 3);
const codigoPorNumero = criarLimitador("codigo-numero", 15 * MINUTO, 5);

const MUITAS_TENTATIVAS = "Muitas tentativas. Tente de novo em alguns minutos.";
const SEM_SERVIDOR = "Não foi possível falar com o servidor agora. Tente de novo.";
const SEM_SESSAO = "Sua sessão acabou. Entre de novo.";
const INDISPONIVEL = "Conta indisponível no momento. Tente de novo mais tarde.";

/** Resposta de erro das ações: `campos` marca o campo com problema (o formulário põe o foco nele). */
export type Falha = { ok: false; erro?: string; campos?: Record<string, string>; semSessao?: boolean; existe?: boolean };

async function ipDoPedido(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
}

function falhaDoServidor(erro: unknown, contexto: string): Falha {
  // Só o código e a mensagem do backend; nunca os dados que a pessoa mandou.
  console.error(`[conta] falha em ${contexto}`, erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : "erro inesperado");
  return { ok: false, erro: SEM_SERVIDOR };
}

// ---------- Criar conta ----------

export async function criarContaAction(dados: {
  nome: string;
  whatsapp: string;
  senha: string;
  confirmar: string;
  aceite: boolean;
}): Promise<{ ok: true; codigo: string; conta: ContaCliente } | Falha> {
  if (!contasConfiguradas()) return { ok: false, erro: INDISPONIVEL };
  const nome = String(dados.nome ?? "").trim();
  const whatsapp = String(dados.whatsapp ?? "").trim();
  const senha = String(dados.senha ?? "");
  const campos: Record<string, string> = {};
  if (nome.length < 2 || nome.length > 120) campos.nome = "Informe seu nome.";
  if (!whatsappValido(whatsapp)) campos.whatsapp = "Informe o WhatsApp com DDD.";
  Object.assign(campos, validarSenhaNova(senha, String(dados.confirmar ?? "")));
  if (dados.aceite !== true) campos.aceite = "Marque que leu a Política de Privacidade.";
  if (Object.keys(campos).length > 0) return { ok: false, campos };

  const ip = await ipDoPedido();
  if (cadastroPorIp.bloqueado(ip)) return { ok: false, erro: "Muitos cadastros por aqui. Tente de novo mais tarde." };
  cadastroPorIp.registrar(ip);

  try {
    const codigo = gerarCodigoRecuperacao();
    const [senhaHash, recuperacaoHash] = await Promise.all([hashDaSenha(senha), hashDaSenha(codigo)]);
    const conta = await criarContaNoBackend({ nome, whatsapp: digitosDoWhatsapp(whatsapp), senhaHash, recuperacaoHash });
    await gravarSessao(conta);
    return { ok: true, codigo, conta: paraCliente(conta) };
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 409) return { ok: false, existe: true, erro: "Já existe uma conta com este WhatsApp" };
    return falhaDoServidor(erro, "criar conta");
  }
}

// ---------- Entrar e sair ----------

export async function entrarAction(dados: { whatsapp: string; senha: string }): Promise<{ ok: true; conta: ContaCliente } | Falha> {
  if (!contasConfiguradas()) return { ok: false, erro: INDISPONIVEL };
  const whatsapp = String(dados.whatsapp ?? "").trim();
  const senha = String(dados.senha ?? "").slice(0, 200);
  if (!whatsappValido(whatsapp)) return { ok: false, campos: { whatsapp: "Informe o WhatsApp com DDD." } };
  if (!senha) return { ok: false, campos: { senha: "Informe a senha." } };

  const numero = digitosDoWhatsapp(whatsapp);
  const ip = await ipDoPedido();
  if (loginPorNumero.bloqueado(numero) || loginPorIp.bloqueado(ip)) return { ok: false, erro: MUITAS_TENTATIVAS };

  try {
    const conta = await buscarContaPorWhatsapp(numero);
    const confere = conta ? await senhaConfereComHash(senha, conta.senhaHash) : await conferirContraNada(senha);
    if (!conta || !confere) {
      loginPorNumero.registrar(numero);
      loginPorIp.registrar(ip);
      await esperar(1000);
      return { ok: false, erro: "WhatsApp ou senha incorretos." };
    }
    loginPorNumero.zerar(numero);
    await gravarSessao(conta);
    return { ok: true, conta: paraCliente(conta) };
  } catch (erro) {
    return falhaDoServidor(erro, "entrar");
  }
}

export async function sairAction(): Promise<{ ok: true }> {
  await limparSessao();
  return { ok: true };
}

// ---------- Minha conta ----------

export async function alterarSenhaAction(dados: { atual: string; nova: string; confirmar: string }): Promise<{ ok: true } | Falha> {
  const conta = await contaAtual();
  if (!conta) return { ok: false, erro: SEM_SESSAO, semSessao: true };
  const atual = String(dados.atual ?? "").slice(0, 200);
  const nova = String(dados.nova ?? "");
  const campos: Record<string, string> = {};
  if (!atual) campos.atual = "Informe a senha atual.";
  const regras = validarSenhaNova(nova, String(dados.confirmar ?? ""));
  if (regras.senha) campos.nova = regras.senha;
  if (regras.confirmar) campos.confirmar = regras.confirmar;
  if (Object.keys(campos).length > 0) return { ok: false, campos };

  if (loginPorNumero.bloqueado(conta.whatsapp)) return { ok: false, erro: MUITAS_TENTATIVAS };
  try {
    if (!(await senhaConfereComHash(atual, conta.senhaHash))) {
      loginPorNumero.registrar(conta.whatsapp);
      await esperar(1000);
      return { ok: false, campos: { atual: "Senha atual incorreta." } };
    }
    loginPorNumero.zerar(conta.whatsapp);
    const nova2 = await trocarSenhaNoBackend(conta.id, { senhaHash: await hashDaSenha(nova), versaoEsperada: conta.versaoSenha });
    // A troca vale na hora e derruba as outras sessões; esta continua, com a versão nova.
    await gravarSessao(nova2);
    return { ok: true };
  } catch (erro) {
    return falhaDoServidor(erro, "alterar senha");
  }
}

export async function novoCodigoAction(dados: { senha: string }): Promise<{ ok: true; codigo: string; conta: ContaCliente } | Falha> {
  const conta = await contaAtual();
  if (!conta) return { ok: false, erro: SEM_SESSAO, semSessao: true };
  const senha = String(dados.senha ?? "").slice(0, 200);
  if (!senha) return { ok: false, campos: { senha: "Informe a senha atual." } };
  if (loginPorNumero.bloqueado(conta.whatsapp)) return { ok: false, erro: MUITAS_TENTATIVAS };
  try {
    if (!(await senhaConfereComHash(senha, conta.senhaHash))) {
      loginPorNumero.registrar(conta.whatsapp);
      await esperar(1000);
      return { ok: false, campos: { senha: "Senha incorreta." } };
    }
    loginPorNumero.zerar(conta.whatsapp);
    const codigo = gerarCodigoRecuperacao();
    // Guarda o hash do código novo; o anterior deixa de valer.
    const atualizada = await trocarRecuperacaoNoBackend(conta.id, await hashDaSenha(codigo));
    return { ok: true, codigo, conta: paraCliente(atualizada) };
  } catch (erro) {
    return falhaDoServidor(erro, "novo código de recuperação");
  }
}

// ---------- Esqueci a senha ----------

/** Caminho A: troca a senha na hora com o código de recuperação e mostra um código novo, uma vez. */
export async function recuperarComCodigoAction(dados: {
  whatsapp: string;
  codigo: string;
  nova: string;
  confirmar: string;
}): Promise<{ ok: true; codigo: string } | Falha> {
  if (!contasConfiguradas()) return { ok: false, erro: INDISPONIVEL };
  const whatsapp = String(dados.whatsapp ?? "").trim();
  const nova = String(dados.nova ?? "");
  const campos: Record<string, string> = {};
  if (!whatsappValido(whatsapp)) campos.whatsapp = "Informe o WhatsApp com DDD.";
  if (!String(dados.codigo ?? "").trim()) campos.codigo = "Informe o código de recuperação.";
  const regras = validarSenhaNova(nova, String(dados.confirmar ?? ""));
  if (regras.senha) campos.nova = regras.senha;
  if (regras.confirmar) campos.confirmar = regras.confirmar;
  if (Object.keys(campos).length > 0) return { ok: false, campos };

  const numero = digitosDoWhatsapp(whatsapp);
  if (codigoPorNumero.bloqueado(numero)) return { ok: false, erro: MUITAS_TENTATIVAS };

  try {
    const conta = await buscarContaPorWhatsapp(numero);
    const codigo = normalizarCodigoRecuperacao(String(dados.codigo));
    const confere = conta && codigo ? await senhaConfereComHash(codigo, conta.recuperacaoHash) : await conferirContraNada(String(dados.codigo));
    if (!conta || !confere) {
      codigoPorNumero.registrar(numero);
      await esperar(1000);
      return { ok: false, erro: "WhatsApp ou código de recuperação incorretos." };
    }
    codigoPorNumero.zerar(numero);
    const novoCodigo = gerarCodigoRecuperacao();
    const [senhaHash, recuperacaoHash] = await Promise.all([hashDaSenha(nova), hashDaSenha(novoCodigo)]);
    await trocarSenhaNoBackend(conta.id, { senhaHash, versaoEsperada: conta.versaoSenha, recuperacaoHash });
    return { ok: true, codigo: novoCodigo };
  } catch (erro) {
    return falhaDoServidor(erro, "recuperar com código");
  }
}

/**
 * Caminho B: cria o pedido de troca pendente (com o hash da senha nova guardado à parte) e devolve o número curto
 * T-1234 para a pessoa mandar pelo WhatsApp. Número sem conta recebe a mesma resposta (com um número de mentira),
 * para a tela não revelar quem tem conta; nada é criado.
 */
export async function pedirTrocaAction(dados: { whatsapp: string; nova: string; confirmar: string }): Promise<{ ok: true; numero: string } | Falha> {
  if (!contasConfiguradas()) return { ok: false, erro: INDISPONIVEL };
  const whatsapp = String(dados.whatsapp ?? "").trim();
  const nova = String(dados.nova ?? "");
  const campos: Record<string, string> = {};
  if (!whatsappValido(whatsapp)) campos.whatsapp = "Informe o WhatsApp com DDD.";
  const regras = validarSenhaNova(nova, String(dados.confirmar ?? ""));
  if (regras.senha) campos.nova = regras.senha;
  if (regras.confirmar) campos.confirmar = regras.confirmar;
  if (Object.keys(campos).length > 0) return { ok: false, campos };

  const numero = digitosDoWhatsapp(whatsapp);
  if (trocaPorNumero.bloqueado(numero)) {
    return { ok: false, erro: "Você já pediu a troca 3 vezes hoje. Tente amanhã ou use o código de recuperação." };
  }
  trocaPorNumero.registrar(numero);

  try {
    const [senhaHash, conta] = await Promise.all([hashDaSenha(nova), buscarContaPorWhatsapp(numero)]);
    if (!conta) return { ok: true, numero: `T-${crypto.randomInt(1000, 10000)}` };
    const pedido = await criarTrocaNoBackend(conta.id, senhaHash);
    return { ok: true, numero: pedido.numero };
  } catch (erro) {
    return falhaDoServidor(erro, "pedir troca de senha");
  }
}

// ---------- Pedidos antigos ----------

/** "Trazer meus pedidos antigos": cria (ou devolve) o pedido de verificação V-1234 da conta conectada. */
export async function pedirVerificacaoAction(): Promise<{ ok: true; numero: string } | { ok: true; jaVerificada: true } | Falha> {
  const conta = await contaAtual();
  if (!conta) return { ok: false, erro: SEM_SESSAO, semSessao: true };
  if (conta.verificadaEm) return { ok: true, jaVerificada: true };
  try {
    const pedido = await criarVerificacaoNoBackend(conta.id);
    return { ok: true, numero: pedido.numero };
  } catch (erro) {
    return falhaDoServidor(erro, "pedir verificação");
  }
}

/**
 * No primeiro login, liga à conta os pedidos que ela já tinha neste aparelho (a lista do "Meus pedidos"), só os
 * que o backend confirmar que foram feitos com o mesmo WhatsApp da conta.
 */
export async function ligarPedidosDoAparelhoAction(ids: string[]): Promise<{ ok: true; ligados: number } | Falha> {
  const conta = await contaAtual();
  if (!conta) return { ok: false, erro: SEM_SESSAO, semSessao: true };
  const validos = [...new Set((Array.isArray(ids) ? ids : []).filter((i): i is string => typeof i === "string" && idValido(i)))].slice(0, 30);
  if (validos.length === 0) return { ok: true, ligados: 0 };
  try {
    const { ligados } = await ligarPedidosNoBackend(conta.id, validos);
    return { ok: true, ligados: ligados.length };
  } catch (erro) {
    return falhaDoServidor(erro, "ligar pedidos");
  }
}
