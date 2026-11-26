import { z } from "zod";
import { enviarParaBotConversa, normalizarTelefone, urlDoSite } from "@/lib/botconversa";
import { contaDaRota } from "@/lib/conta-auth";
import { formatarWhatsapp } from "@/lib/conta-regras";
import { ErroPedidosApi, criarPedido, retiradaConfigurada } from "@/lib/pedidos-api";
import { avisoDoPedido, dataDeRetiradaValida } from "@/lib/retirada";

const item = z.object({
  codigo: z.string().trim().min(1).max(40),
  nome: z.string().trim().min(1).max(200),
  quantidade: z.number().int().min(1).max(999),
  preco: z.number().min(0).max(10_000_000),
});

const retiradaSchema = z.object({
  cliente: z.object({
    nome: z.string().trim().min(2).max(120),
    whatsapp: z.string().trim().regex(/^[\d\s()+-]{10,20}$/),
    email: z.union([z.literal(""), z.email().max(160)]).optional(),
  }),
  itens: z.array(item).min(1).max(50),
  observacao: z.string().trim().max(500).optional(),
  /** Dia de retirada escolhido. A data precisa estar na janela de dias úteis (conferido abaixo). */
  retirada: z.object({
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    tipo: z.enum(["proximo-dia-util", "escolhido"]),
  }),
  /** O cliente marcou "Autorizo a Multsystems a falar comigo pelo WhatsApp sobre este pedido". */
  aceite: z.literal(true),
});

// Limite simples por IP: até 5 pedidos a cada 10 minutos. Fica na memória do servidor (melhor esforço, como o `deveEnviar`).
const JANELA_MS = 10 * 60_000;
const MAXIMO = 5;
const pedidosPorIp = new Map<string, number[]>();

function passouDoLimite(ip: string) {
  const agora = Date.now();
  const recentes = (pedidosPorIp.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  if (recentes.length >= MAXIMO) {
    pedidosPorIp.set(ip, recentes);
    return true;
  }
  pedidosPorIp.set(ip, [...recentes, agora]);
  // Não deixa o mapa crescer para sempre.
  if (pedidosPorIp.size > 5000) for (const [chave, tempos] of pedidosPorIp) if (tempos.every((t) => agora - t >= JANELA_MS)) pedidosPorIp.delete(chave);
  return false;
}

/**
 * POST /api/retirada: cria o pedido de retirada na loja no backend e avisa a loja pelo BotConversa.
 * Os preços vêm do carrinho do cliente: a loja os confere na hora de confirmar (por isso o painel avisa).
 * Com a conta conectada (cookie `conta`), o pedido sai com o nome e o WhatsApp da conta (os do formulário são
 * ignorados) e grava o `contaId`.
 * Responde { ok, id, codigo, retirada, aviso } ou { ok: false, erro } com 422 (dados; erro "data" quando o dia de retirada não vale mais), 429 (muitos pedidos),
 * 502 (backend fora do ar) ou 503 (retirada não configurada).
 */
export async function POST(request: Request) {
  if (!retiradaConfigurada()) return Response.json({ ok: false, erro: "indisponivel" }, { status: 503 });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ ok: false, erro: "invalido" }, { status: 400 });
  }
  const resultado = retiradaSchema.safeParse(corpo);
  if (!resultado.success) return Response.json({ ok: false, erro: "invalido" }, { status: 422 });

  const { itens, observacao, retirada } = resultado.data;
  // Conectado: quem manda é a conta (o navegador não escolhe de quem é o pedido).
  const conta = await contaDaRota();
  const cliente = conta
    ? { nome: conta.nome, whatsapp: formatarWhatsapp(conta.whatsapp), email: resultado.data.cliente.email }
    : resultado.data.cliente;
  const agora = new Date();
  // O dia pode ter deixado de valer (a pessoa deixou o formulário aberto): o carrinho recalcula a lista.
  if (!dataDeRetiradaValida(retirada.data, agora)) return Response.json({ ok: false, erro: "data" }, { status: 422 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
  if (passouDoLimite(ip)) return Response.json({ ok: false, erro: "muitos-pedidos" }, { status: 429 });
  const aviso = avisoDoPedido(agora);

  let pedido;
  try {
    pedido = await criarPedido({
      cliente: { nome: cliente.nome, whatsapp: cliente.whatsapp, ...(cliente.email ? { email: cliente.email } : {}) },
      itens,
      ...(observacao ? { observacao } : {}),
      aviso: aviso.tipo,
      retirada,
      ...(conta ? { contaId: conta.id } : {}),
    });
  } catch (erro) {
    console.error("[retirada] falha ao criar o pedido", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
    return Response.json({ ok: false, erro: "falha" }, { status: 502 });
  }

  const unidades = itens.reduce((s, i) => s + i.quantidade, 0);
  console.info("[retirada] pedido criado", { codigo: pedido.codigo, itens: itens.length, total: pedido.total });
  enviarParaBotConversa({
    tipo: "retirada",
    telefone: normalizarTelefone(cliente.whatsapp),
    nome: cliente.nome,
    email: cliente.email || undefined,
    prioridade: unidades >= 5 || pedido.total >= 5000 ? "alta" : "normal",
    resumo: itens.map((i) => `${i.quantidade}x ${i.nome}`).join("; ").slice(0, 900),
    total: pedido.total,
    link: urlDoSite("/painel"),
    // Preços informados pelo carrinho do cliente: a loja confere ao confirmar.
    extra: { codigo_pedido: pedido.codigo, aviso: aviso.tipo, retirada_em: retirada.data, precos: "informados pelo site, conferir na loja" },
  });

  return Response.json({
    ok: true,
    id: pedido.id,
    codigo: pedido.codigo,
    retirada,
    aviso: { tipo: aviso.tipo, titulo: aviso.titulo, texto: aviso.texto, proximoDiaUtil: aviso.proximoDiaUtil },
  });
}
