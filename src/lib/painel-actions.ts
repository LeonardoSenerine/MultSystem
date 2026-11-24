"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { enviarMensagemAoCliente, normalizarTelefone } from "@/lib/botconversa";
import { montarEdicao } from "@/lib/edicao-pedido";
import { urlDoSite } from "@/lib/site";
import { ErroPedidosApi, buscarPedido, editarPedidoNoBackend, idValido, mudarStatusDoPedido } from "@/lib/pedidos-api";
import { COOKIE_PAINEL, exigirPainel, novoCookie, senhaConfere } from "@/lib/painel-auth";
import {
  TIPO_EVENTO_CLIENTE,
  linkWhatsAppDoCliente,
  mensagemDoEstado,
  type StatusPedido,
  type ViaMensagem,
} from "@/lib/retirada";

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

export type ResultadoMudanca =
  | {
      ok: true;
      /** "botconversa" quando o BotConversa enviou a mensagem; null quando não enviou (ou quando o estado não tem mensagem). */
      enviadoPor: "botconversa" | null;
      /** Link do WhatsApp pessoal com a mensagem pronta, só quando o BotConversa não enviou. */
      whatsapp: string | null;
    }
  | { ok: false; erro: string };

const STATUS_PERMITIDOS: StatusPedido[] = ["confirmado", "pronto", "retirado", "cancelado"];

/** Quais estados podem vir depois de cada um (o mesmo quadro do backend, que confere de novo no PATCH). */
const TRANSICOES: Record<StatusPedido, StatusPedido[]> = {
  aguardando: ["confirmado", "cancelado"],
  confirmado: ["pronto", "cancelado"],
  pronto: ["retirado", "cancelado"],
  retirado: [],
  cancelado: [],
};

/**
 * Muda o estado de um pedido e avisa o cliente. A ordem é: ler o pedido e validar a transição, montar a mensagem,
 * tentar o BotConversa (espera até 6 s) e, por fim, o PATCH, que grava no histórico como a mensagem saiu
 * ("botconversa" ou "whatsapp-manual"). Se o BotConversa não enviou, devolve o link do WhatsApp pessoal para a loja
 * enviar com um clique. "Retirado" não tem mensagem.
 */
export async function mudarStatus(id: string, status: StatusPedido, motivo?: string): Promise<ResultadoMudanca> {
  await exigirPainel();
  if (!idValido(id) || !STATUS_PERMITIDOS.includes(status)) return { ok: false, erro: "Pedido inválido." };
  const razao = motivo?.trim().slice(0, 300) || undefined;
  const jaMudou = () => {
    revalidatePath("/painel");
    return { ok: false as const, erro: "Este pedido já mudou de estado. A lista foi atualizada." };
  };

  try {
    const atual = await buscarPedido(id);
    if (!atual) return { ok: false, erro: "Pedido não encontrado." };
    if (!TRANSICOES[atual.status].includes(status)) return jaMudou();

    const link = urlDoSite(`/pedido/${atual.id}`);
    const mensagem = mensagemDoEstado(atual, status, link, new Date(), razao);
    let via: ViaMensagem | undefined;
    if (mensagem && status !== "retirado") {
      const enviou = await enviarMensagemAoCliente({
        tipo: TIPO_EVENTO_CLIENTE[status as keyof typeof TIPO_EVENTO_CLIENTE],
        telefone: normalizarTelefone(atual.cliente.whatsapp),
        nome: atual.cliente.nome,
        mensagem,
        codigo: atual.codigo,
        link,
        retiradaEm: atual.retirada?.data,
        status,
      });
      via = enviou ? "botconversa" : "whatsapp-manual";
    }

    let pedido;
    try {
      pedido = await mudarStatusDoPedido(id, status, status === "cancelado" ? razao : undefined, via);
    } catch (erro) {
      // Raro: a transição já foi checada. Se o BotConversa chegou a enviar, o cliente recebeu a mensagem mesmo assim.
      if (via === "botconversa") console.error("[painel] mensagem enviada pelo BotConversa, mas o estado não foi salvo", atual.codigo, status);
      throw erro;
    }
    revalidatePath("/painel");
    revalidatePath(`/pedido/${id}`);
    return {
      ok: true,
      enviadoPor: via === "botconversa" ? "botconversa" : null,
      whatsapp: via === "whatsapp-manual" && mensagem ? linkWhatsAppDoCliente(pedido, mensagem) : null,
    };
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 409) return jaMudou();
    if (erro instanceof ErroPedidosApi && erro.status === 404) return { ok: false, erro: "Pedido não encontrado." };
    console.error("[painel] falha ao mudar o estado do pedido", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
    return { ok: false, erro: "Não foi possível falar com o servidor de pedidos. Tente de novo." };
  }
}

export type DadosDaEdicaoDaLoja = {
  itens: { codigo: string; quantidade: number }[];
  retirada?: { data: string; tipo: "proximo-dia-util" | "escolhido" };
  observacao: string;
  cliente: { nome: string; whatsapp: string };
};

export type ResultadoEdicao = { ok: true } | { ok: false; erro: string };

/** Edição do pedido pela loja: tudo o que o cliente pode mudar, mais o nome e o WhatsApp. */
export async function editarPedido(id: string, dados: DadosDaEdicaoDaLoja): Promise<ResultadoEdicao> {
  await exigirPainel();
  if (!idValido(id)) return { ok: false, erro: "Pedido inválido." };
  const nome = String(dados.cliente?.nome ?? "").trim();
  const whatsapp = String(dados.cliente?.whatsapp ?? "").trim();
  if (nome.length < 2 || nome.length > 120) return { ok: false, erro: "Informe o nome do cliente." };
  if (!/^[\d\s()+-]{10,20}$/.test(whatsapp) || whatsapp.replace(/\D/g, "").length < 10) return { ok: false, erro: "Informe o WhatsApp com DDD." };
  if (!Array.isArray(dados.itens) || dados.itens.length < 1) return { ok: false, erro: "O pedido precisa ficar com pelo menos 1 item." };
  if (dados.itens.some((i) => !Number.isInteger(i.quantidade) || i.quantidade < 1 || i.quantidade > 999)) return { ok: false, erro: "Quantidade inválida (de 1 a 999)." };
  const observacao = String(dados.observacao ?? "").slice(0, 500);

  try {
    const atual = await buscarPedido(id);
    if (!atual) return { ok: false, erro: "Pedido não encontrado." };
    if (atual.status !== "aguardando" && atual.status !== "confirmado") {
      revalidatePath("/painel");
      return { ok: false, erro: "Este pedido já mudou de estado e não pode mais ser editado. A lista foi atualizada." };
    }
    const retirada = dados.retirada && /^\d{4}-\d{2}-\d{2}$/.test(dados.retirada.data) ? dados.retirada : undefined;
    const r = montarEdicao(atual, { itens: dados.itens, retirada, observacao, cliente: { nome, whatsapp } }, "loja");
    if (!r.ok) {
      if (r.erro === "nada") return { ok: false, erro: "Nada foi alterado." };
      if (r.erro === "data") return { ok: false, erro: "Esse dia não está disponível. Escolha outro." };
      return { ok: false, erro: "Itens inválidos." };
    }
    await editarPedidoNoBackend(id, r.edicao);
    revalidatePath("/painel");
    revalidatePath(`/pedido/${id}`);
    return { ok: true };
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 409) {
      revalidatePath("/painel");
      return { ok: false, erro: "Este pedido já mudou de estado e não pode mais ser editado. A lista foi atualizada." };
    }
    console.error("[painel] falha ao editar o pedido", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
    return { ok: false, erro: "Não foi possível salvar a edição. Tente de novo." };
  }
}
