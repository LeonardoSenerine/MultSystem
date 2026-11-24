import { z } from "zod";
import { enviarParaBotConversa, normalizarTelefone, urlDoSite } from "@/lib/botconversa";
import { montarEdicao } from "@/lib/edicao-pedido";
import { ErroPedidosApi, buscarPedido, editarPedidoNoBackend, idValido, retiradaConfigurada } from "@/lib/pedidos-api";

const edicaoSchema = z.object({
  /** Os 4 últimos dígitos do WhatsApp do pedido. */
  digitos: z.string().regex(/^\d{4}$/),
  itens: z
    .array(z.object({ codigo: z.string().trim().min(1).max(60), quantidade: z.number().int().min(1).max(999) }))
    .min(1)
    .max(50),
  retirada: z.object({ data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), tipo: z.enum(["proximo-dia-util", "escolhido"]) }).optional(),
  observacao: z.string().trim().max(500).optional(),
});

// Limite de tentativas ERRADAS dos 4 dígitos: 5 por pedido a cada 10 minutos (na memória, melhor esforço).
const JANELA_MS = 10 * 60_000;
const MAXIMO_ERROS = 5;
const errosPorPedido = new Map<string, number[]>();

const errosRecentes = (id: string) => {
  const agora = Date.now();
  const recentes = (errosPorPedido.get(id) ?? []).filter((t) => agora - t < JANELA_MS);
  if (recentes.length) errosPorPedido.set(id, recentes);
  else errosPorPedido.delete(id);
  return recentes;
};
const registrarErro = (id: string) => {
  errosPorPedido.set(id, [...errosRecentes(id), Date.now()]);
  if (errosPorPedido.size > 5000) for (const chave of errosPorPedido.keys()) errosRecentes(chave);
};

const ultimos4 = (whatsapp: string) => whatsapp.replace(/\D/g, "").slice(-4);

/**
 * POST /api/pedido/[id]/editar: o cliente altera o pedido (quantidades, remover itens, dia de retirada, observação).
 * Só com o pedido em "aguardando" ou "confirmado" e com os 4 últimos dígitos do WhatsApp do pedido.
 * Responde { ok: true, confirmado } ou { ok: false, erro } com 400/422 (dados), 403 (dígitos errados),
 * 404, 409 (estado: erro "estado"; ou nada mudou: "nada"), 429 (muitas tentativas), 502 ou 503.
 * Se o pedido já estava confirmado, avisa a loja pelo BotConversa (retirada_editada).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!retiradaConfigurada()) return Response.json({ ok: false, erro: "indisponivel" }, { status: 503 });
  const { id } = await params;
  if (!idValido(id)) return Response.json({ ok: false, erro: "nao-encontrado" }, { status: 404 });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ ok: false, erro: "invalido" }, { status: 400 });
  }
  const resultado = edicaoSchema.safeParse(corpo);
  if (!resultado.success) return Response.json({ ok: false, erro: "invalido" }, { status: 422 });
  const { digitos, itens, retirada, observacao } = resultado.data;

  if (errosRecentes(id).length >= MAXIMO_ERROS) return Response.json({ ok: false, erro: "muitas-tentativas" }, { status: 429 });

  try {
    const atual = await buscarPedido(id);
    if (!atual) return Response.json({ ok: false, erro: "nao-encontrado" }, { status: 404 });
    if (digitos !== ultimos4(atual.cliente.whatsapp)) {
      registrarErro(id);
      return Response.json({ ok: false, erro: "digitos" }, { status: 403 });
    }
    if (atual.status !== "aguardando" && atual.status !== "confirmado") return Response.json({ ok: false, erro: "estado" }, { status: 409 });

    const r = montarEdicao(atual, { itens, retirada, observacao }, "cliente");
    if (!r.ok) {
      if (r.erro === "nada") return Response.json({ ok: false, erro: "nada" }, { status: 409 });
      return Response.json({ ok: false, erro: r.erro }, { status: 422 });
    }

    const pedido = await editarPedidoNoBackend(id, r.edicao);
    const confirmado = atual.status === "confirmado";
    console.info("[retirada] pedido editado pelo cliente", { codigo: pedido.codigo, confirmado });
    if (confirmado) {
      enviarParaBotConversa({
        tipo: "retirada_editada",
        telefone: normalizarTelefone(pedido.cliente.whatsapp),
        nome: pedido.cliente.nome,
        resumo: r.edicao.resumo,
        total: pedido.total,
        link: urlDoSite("/painel"),
        extra: { codigo_pedido: pedido.codigo, ...(pedido.retirada ? { retirada_em: pedido.retirada.data } : {}) },
      });
    }
    return Response.json({ ok: true, confirmado });
  } catch (erro) {
    if (erro instanceof ErroPedidosApi && erro.status === 409) return Response.json({ ok: false, erro: "estado" }, { status: 409 });
    console.error("[retirada] falha ao editar o pedido", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
    return Response.json({ ok: false, erro: "falha" }, { status: 502 });
  }
}
