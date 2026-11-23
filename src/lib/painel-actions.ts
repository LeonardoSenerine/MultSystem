"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { urlDoSite } from "@/lib/site";
import { ErroPedidosApi, idValido, mudarStatusDoPedido } from "@/lib/pedidos-api";
import { COOKIE_PAINEL, exigirPainel, novoCookie, senhaConfere } from "@/lib/painel-auth";
import { linkWhatsAppDoCliente, mensagemCancelar, mensagemConfirmar, mensagemPronto, type StatusPedido } from "@/lib/retirada";

export type EstadoLogin = { erro?: string };

/** Login do painel: confere a senha e grava o cookie. Errar a senha custa 1 segundo de espera. */
export async function entrar(_anterior: EstadoLogin, dados: FormData): Promise<EstadoLogin> {
  const senha = String(dados.get("senha") ?? "").slice(0, 200);
  const cookie = senhaConfere(senha) ? novoCookie() : null;
  if (!cookie) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { erro: "Senha incorreta." };
  }
  (await cookies()).set(COOKIE_PAINEL, cookie.valor, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: cookie.expiraEm,
  });
  redirect("/painel");
}

export async function sair() {
  (await cookies()).delete(COOKIE_PAINEL);
  redirect("/painel/login");
}

export type ResultadoMudanca = { ok: true; whatsapp: string | null } | { ok: false; erro: string };

const STATUS_PERMITIDOS: StatusPedido[] = ["confirmado", "pronto", "retirado", "cancelado"];

/**
 * Muda o estado de um pedido (PATCH no backend), atualiza a página e devolve o link do WhatsApp com a mensagem
 * certa para o cliente (o painel abre numa nova aba). "Retirado" não tem mensagem.
 */
export async function mudarStatus(id: string, status: StatusPedido, motivo?: string): Promise<ResultadoMudanca> {
  await exigirPainel();
  if (!idValido(id) || !STATUS_PERMITIDOS.includes(status)) return { ok: false, erro: "Pedido inválido." };
  const razao = motivo?.trim().slice(0, 300) || undefined;

  try {
    const pedido = await mudarStatusDoPedido(id, status, status === "cancelado" ? razao : undefined);
    revalidatePath("/painel");
    revalidatePath(`/pedido/${id}`);
    let mensagem: string | null = null;
    if (status === "confirmado") mensagem = mensagemConfirmar(pedido, urlDoSite(`/pedido/${pedido.id}`));
    else if (status === "pronto") mensagem = mensagemPronto(pedido, new Date());
    else if (status === "cancelado") mensagem = mensagemCancelar(pedido, razao);
    return { ok: true, whatsapp: mensagem ? linkWhatsAppDoCliente(pedido, mensagem) : null };
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 409) {
      revalidatePath("/painel");
      return { ok: false, erro: "Este pedido já mudou de estado. A lista foi atualizada." };
    }
    if (erro instanceof ErroPedidosApi && erro.status === 404) return { ok: false, erro: "Pedido não encontrado." };
    console.error("[painel] falha ao mudar o estado do pedido", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
    return { ok: false, erro: "Não foi possível falar com o servidor de pedidos. Tente de novo." };
  }
}
