import { contaDaRota } from "@/lib/conta-auth";
import { paraCliente } from "@/lib/contas-api";

/**
 * GET /api/conta/atual: quem está conectado, para o topo, o menu, o carrinho e o "Meus pedidos".
 * Responde { conectado: false } ou { conectado: true, conta: { nome, whatsapp, verificada, ... } }, sem hash nem
 * versão da senha. Sempre dinâmico (lê o cookie), nunca em cache.
 */
export async function GET() {
  const conta = await contaDaRota();
  const cabecalhos = { "Cache-Control": "no-store" };
  if (!conta) return Response.json({ conectado: false }, { headers: cabecalhos });
  return Response.json({ conectado: true, conta: paraCliente(conta) }, { headers: cabecalhos });
}
