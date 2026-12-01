/*
 * O estado dos limites fica no processo do backend (Discloud), não na memória de uma instância da Vercel.
 * Só é importado pelo servidor do site: `chamar` envia PEDIDOS_API_TOKEN e nunca expõe o token ao navegador.
 */
import { chamar } from "@/lib/pedidos-api";

export type PoliticaLimite =
  | "login-numero"
  | "login-ip"
  | "cadastro-ip"
  | "troca-numero"
  | "codigo-numero"
  | "retirada-ip"
  | "editar-pedido"
  | "botconversa-entrada"
  | "meus-pedidos-ip";

export function loginBloqueado(numero: string, ip?: string): Promise<boolean> {
  return chamar<{ bloqueado: boolean }>("/limites/login", {
    method: "POST",
    body: JSON.stringify({ acao: "bloqueado", numero, ...(ip ? { ip } : {}) }),
  }).then((resposta) => resposta.bloqueado);
}

export function registrarFalhaLogin(numero: string, ip?: string): Promise<void> {
  return chamar<{ ok: true }>("/limites/login", {
    method: "POST",
    body: JSON.stringify({ acao: "registrar", numero, ...(ip ? { ip } : {}) }),
  }).then(() => undefined);
}

export function zerarFalhasLogin(numero: string): Promise<void> {
  return chamar<{ ok: true }>("/limites/login", {
    method: "POST",
    body: JSON.stringify({ acao: "zerar", numero }),
  }).then(() => undefined);
}

export function limiteBloqueado(politica: PoliticaLimite, ...chaves: string[]): Promise<boolean> {
  return chamar<{ bloqueado: boolean }>(`/limites/${politica}`, {
    method: "POST",
    body: JSON.stringify({ acao: "bloqueado", chaves }),
  }).then((resposta) => resposta.bloqueado);
}

export function registrarLimite(politica: PoliticaLimite, ...chaves: string[]): Promise<void> {
  return chamar<{ ok: true }>(`/limites/${politica}`, {
    method: "POST",
    body: JSON.stringify({ acao: "registrar", chaves }),
  }).then(() => undefined);
}

export function consumirLimite(politica: PoliticaLimite, chave: string): Promise<boolean> {
  return chamar<{ permitido: boolean }>(`/limites/${politica}`, {
    method: "POST",
    body: JSON.stringify({ acao: "consumir", chave }),
  }).then((resposta) => resposta.permitido);
}

export function zerarLimite(politica: PoliticaLimite, chave: string): Promise<void> {
  return chamar<{ ok: true }>(`/limites/${politica}`, {
    method: "POST",
    body: JSON.stringify({ acao: "zerar", chave }),
  }).then(() => undefined);
}
