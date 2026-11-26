import { z } from "zod";
import { contaDaRota } from "@/lib/conta-auth";
import { idValido } from "@/lib/id-pedido";
import { buscarPedido, listarPedidos, retiradaConfigurada } from "@/lib/pedidos-api";
import { resumirPedido, type ResumoDoPedido } from "@/lib/resumo-pedido";

const MAXIMO_IDS = 30;

const corpoSchema = z.object({
  // Cada id é conferido com idValido mais abaixo: um id estranho não derruba a lista, só é descartado.
  ids: z.array(z.string().max(64)).max(MAXIMO_IDS),
});

// Limite simples por IP: até 20 chamadas a cada 10 minutos. Fica na memória do servidor (melhor esforço, como em /api/retirada).
const JANELA_MS = 10 * 60_000;
const MAXIMO_CHAMADAS = 20;
const chamadasPorIp = new Map<string, number[]>();

function passouDoLimite(ip: string) {
  const agora = Date.now();
  const recentes = (chamadasPorIp.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  if (recentes.length >= MAXIMO_CHAMADAS) {
    chamadasPorIp.set(ip, recentes);
    return true;
  }
  chamadasPorIp.set(ip, [...recentes, agora]);
  if (chamadasPorIp.size > 5000) for (const [chave, tempos] of chamadasPorIp) if (tempos.every((t) => agora - t >= JANELA_MS)) chamadasPorIp.delete(chave);
  return false;
}

/**
 * POST /api/meus-pedidos  { ids: string[] }: devolve o RESUMO dos pedidos que o navegador guardou (sem telefone,
 * e-mail nem nome). O link de cada pedido já é secreto; aqui só se confere o id e se busca o pedido no backend, em
 * paralelo e tolerando falha de um deles (esse fica de fora, sem sair da lista do navegador).
 * Com a conta conectada, junta os pedidos da conta (os feitos com ela e os ligados a ela; se a conta é verificada, também
 * todos os do WhatsApp dela) e informa os ids deles em `daConta`, para a página não oferecer "Tirar da lista".
 * Responde { ok, pedidos, removidos, daConta } (removidos = ids inválidos ou que não existem mais, para o navegador tirar),
 * ou { ok: false, erro } com 400/422 (corpo inválido ou mais de 30 ids), 429 (limite), 502 (backend fora do ar) ou 503.
 */
export async function POST(request: Request) {
  if (!retiradaConfigurada()) return Response.json({ ok: false, erro: "indisponivel" }, { status: 503 });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ ok: false, erro: "invalido" }, { status: 400 });
  }
  const resultado = corpoSchema.safeParse(corpo);
  if (!resultado.success) return Response.json({ ok: false, erro: "invalido" }, { status: 422 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
  if (passouDoLimite(ip)) return Response.json({ ok: false, erro: "muitas-chamadas" }, { status: 429 });

  const unicos = [...new Set(resultado.data.ids)];
  const validos = unicos.filter(idValido);
  const removidos = unicos.filter((id) => !idValido(id));

  const conta = await contaDaRota();
  const [buscas, daContaBruto] = await Promise.all([
    Promise.allSettled(validos.map((id) => buscarPedido(id))),
    conta
      ? listarPedidos(undefined, { contaId: conta.id, ...(conta.verificadaEm ? { whatsapp: conta.whatsapp } : {}) }).then(
          (lista) => lista,
          () => null,
        )
      : Promise.resolve(null),
  ]);
  const pedidos: ResumoDoPedido[] = [];
  let falhas = 0;
  buscas.forEach((b, n) => {
    if (b.status === "rejected") falhas++;
    else if (b.value === null) removidos.push(validos[n]);
    else pedidos.push(resumirPedido(b.value));
  });

  // Pedidos da conta que ainda não vieram pela lista do aparelho.
  const daConta: string[] = [];
  if (daContaBruto) {
    const jaTem = new Set(pedidos.map((p) => p.id));
    for (const p of daContaBruto) {
      daConta.push(p.id);
      if (!jaTem.has(p.id)) pedidos.push(resumirPedido(p));
    }
  }

  // Se o backend não respondeu para nenhum dos pedidos (nem para os da conta), avisa a página (ela mostra "Tentar de novo").
  const idsFalharam = validos.length > 0 && falhas === validos.length;
  const listaDaContaFalhou = Boolean(conta) && daContaBruto === null;
  if (conta ? listaDaContaFalhou && (validos.length === 0 || idsFalharam) : idsFalharam) {
    return Response.json({ ok: false, erro: "falha" }, { status: 502 });
  }

  return Response.json({ ok: true, pedidos, removidos, daConta });
}
