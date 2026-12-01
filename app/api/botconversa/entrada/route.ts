import { normalizarTelefone } from "@/lib/botconversa";
import { textosIguais } from "@/lib/conta-seguranca";
import { buscarPendencia, resolverPendencia } from "@/lib/contas-api";
import { consumirLimite } from "@/lib/limite-api";
import { ErroPedidosApi, retiradaConfigurada } from "@/lib/pedidos-api";

/*
 * Confirmação automática pelo BotConversa. O cliente manda uma mensagem do PRÓPRIO WhatsApp ("Confirmar troca de
 * senha T-4821" ou "Confirmar minha conta V-1234"); o fluxo do BotConversa chama esta rota com o telefone de quem
 * mandou e o texto. O WhatsApp garante o remetente, então, se o número é o mesmo da conta do pedido, vale como prova.
 *
 * Variável: BOTCONVERSA_ENTRADA_TOKEN (cabeçalho X-Token ou ?token=). Sem ela, a rota recusa tudo (401).
 * Corpo: { telefone, mensagem }. Responde SEMPRE em JSON { ok, resposta }: o fluxo manda `resposta` ao cliente.
 * Status: 200 (resultado normal, certo ou não), 400 (corpo inválido), 401 (sem token), 429 (limite), 503 (sem backend).
 */

const RESPOSTA = {
  trocaFeita: "Pronto! Sua nova senha já vale. Entre no site com ela.",
  contaVerificada: "Pronto! Sua conta foi confirmada. Seus pedidos antigos já aparecem em Meus pedidos.",
  numeroDiferente: "Esta mensagem precisa ser enviada do WhatsApp cadastrado na conta.",
  naoEncontrado: "Não encontramos esse pedido. Peça a troca de novo no site.",
  naoEncontradoVerificacao: "Não encontramos esse pedido. Peça a confirmação de novo no site.",
  muitas: "Muitas mensagens em pouco tempo. Tente de novo em alguns minutos.",
} as const;

function tokenValido(request: Request): boolean {
  const esperado = process.env.BOTCONVERSA_ENTRADA_TOKEN?.trim();
  if (!esperado) return false;
  const enviado = request.headers.get("x-token") ?? new URL(request.url).searchParams.get("token") ?? "";
  return enviado.length > 0 && textosIguais(enviado, esperado);
}

export async function POST(request: Request) {
  if (!tokenValido(request)) return Response.json({ ok: false, resposta: "Não autorizado." }, { status: 401 });
  if (!retiradaConfigurada()) return Response.json({ ok: false, resposta: "Serviço indisponível no momento." }, { status: 503 });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ ok: false, resposta: "Corpo inválido." }, { status: 400 });
  }
  const { telefone, mensagem } = (corpo ?? {}) as { telefone?: unknown; mensagem?: unknown };
  if (typeof telefone !== "string" || typeof mensagem !== "string" || telefone.replace(/\D/g, "").length < 10) {
    return Response.json({ ok: false, resposta: "Corpo inválido." }, { status: 400 });
  }

  // Quem manda, já normalizado (só dígitos, com 55): é a chave do limite e da conferência com a conta.
  const remetente = normalizarTelefone(telefone).slice(1);
  try {
    if (!(await consumirLimite("botconversa-entrada", remetente))) {
      return Response.json({ ok: false, resposta: RESPOSTA.muitas }, { status: 429 });
    }
  } catch (erro) {
    console.error("[botconversa-entrada] falha ao consultar limite", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : "erro inesperado");
    return Response.json({ ok: false, resposta: "Não foi possível confirmar agora. Tente de novo em instantes." }, { status: 502 });
  }

  // O pedido: T-1234 (troca de senha) ou V-1234 (verificação da conta), em qualquer lugar da mensagem.
  const achado = /\b([TV])-(\d{4})\b/i.exec(mensagem);
  if (!achado) return Response.json({ ok: false, resposta: RESPOSTA.naoEncontrado });
  const tipoPedido = achado[1].toUpperCase();
  const numero = `${tipoPedido}-${achado[2]}`;
  const naoEncontrado = tipoPedido === "V" ? RESPOSTA.naoEncontradoVerificacao : RESPOSTA.naoEncontrado;

  try {
    const pendencia = await buscarPendencia(numero);
    if (!pendencia) {
      console.info("[botconversa-entrada]", numero, "não encontrado ou expirado");
      return Response.json({ ok: false, resposta: naoEncontrado });
    }
    // A prova: o número que mandou a mensagem é o mesmo da conta do pedido.
    if (pendencia.conta.whatsapp !== remetente) {
      console.info("[botconversa-entrada]", numero, "número diferente do da conta");
      return Response.json({ ok: false, resposta: RESPOSTA.numeroDiferente });
    }
    if (pendencia.tipo === "troca") await resolverPendencia(pendencia.conta.id, "troca/aprovar", numero);
    else await resolverPendencia(pendencia.conta.id, "verificacao/confirmar", numero);
    console.info("[botconversa-entrada]", numero, "aprovado");
    return Response.json({ ok: true, resposta: pendencia.tipo === "troca" ? RESPOSTA.trocaFeita : RESPOSTA.contaVerificada });
  } catch (erro) {
    // 409 aqui é corrida (o pedido acabou de ser resolvido ou expirou): vale como "não encontrado".
    if (erro instanceof ErroPedidosApi && (erro.status === 404 || erro.status === 409)) return Response.json({ ok: false, resposta: naoEncontrado });
    console.error("[botconversa-entrada] falha", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : "erro inesperado");
    return Response.json({ ok: false, resposta: "Não foi possível confirmar agora. Tente de novo em instantes." }, { status: 502 });
  }
}
