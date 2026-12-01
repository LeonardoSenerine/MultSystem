import { getProdutos, nomeDaMarca } from "@/lib/catalogo";
import { sugerirParaCarrinho, sugerirParecidos } from "@/lib/sugestoes";
import type { ProdutoCatalogo } from "@/types";

/** O resumo que o carrinho do navegador sabe guardar. */
const resumo = (p: ProdutoCatalogo) => ({
  codigo: p.codigo,
  slug: p.slug,
  nome: p.nome,
  marca: nomeDaMarca.get(p.marca) ?? "",
  imagem: p.imagem,
  temFoto: p.temFoto,
  preco: p.preco,
  estoque: p.estoque,
});

/**
 * GET /api/sugestoes?codigos=0012460,0012724: produtos que combinam com o que está no carrinho
 * (regras em src/data/sugestoes.ts), o "Complete o seu pedido".
 * Com `&tipo=parecidos`: produtos parecidos com os do carrinho (mesma subcategoria e preço próximo), para a
 * fileira "Produtos parecidos" logo abaixo. Esta não repete o que o "Complete o seu pedido" já mostra.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const codigos = (url.searchParams.get("codigos") ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter((c) => /^[\w-]{1,20}$/.test(c))
    .slice(0, 30);
  if (codigos.length === 0) return Response.json([]);

  const todos = await getProdutos();
  const porCodigo = new Map(todos.map((p) => [p.codigo, p]));
  const noCarrinho = codigos.flatMap((c) => porCodigo.get(c) ?? []);
  const complementares = sugerirParaCarrinho(noCarrinho, todos, 4);

  if (url.searchParams.get("tipo") === "parecidos") {
    return Response.json(sugerirParecidos(noCarrinho, todos, 8, complementares.map((p) => p.codigo)).map(resumo));
  }
  return Response.json(complementares.map(resumo));
}
