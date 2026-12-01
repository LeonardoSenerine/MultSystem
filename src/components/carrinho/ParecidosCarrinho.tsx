"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ControleCarrinho } from "@/components/carrinho/ControleCarrinho";
import { FotoProduto } from "@/components/catalogo/FotoProduto";
import { useCarrinho, type ProdutoResumo } from "@/lib/carrinho";
import { formatarPreco, quebravel } from "@/lib/formato";

/**
 * "Produtos parecidos": uma fileira que rola para o lado (com encaixe) logo abaixo do "Complete o seu pedido", com
 * outros produtos do mesmo tipo dos que estão no carrinho e de preço próximo. A lista vem de /api/sugestoes?tipo=parecidos
 * e muda quando o carrinho muda. A fileira rola por dentro: a página nunca ganha rolagem lateral.
 */
export function ParecidosCarrinho() {
  const itens = useCarrinho();
  const codigos = itens.map((i) => i.codigo).sort().join(",");
  const [resultado, setResultado] = useState<{ chave: string; produtos: ProdutoResumo[] }>({ chave: "", produtos: [] });

  useEffect(() => {
    if (!codigos) return;
    const controle = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/sugestoes?tipo=parecidos&codigos=${encodeURIComponent(codigos)}`, { signal: controle.signal })
        .then((r) => (r.ok ? (r.json() as Promise<ProdutoResumo[]>) : []))
        .then((produtos) => setResultado({ chave: codigos, produtos }))
        .catch(() => {});
    }, 500);
    return () => {
      window.clearTimeout(t);
      controle.abort();
    };
  }, [codigos]);

  if (!codigos || resultado.chave !== codigos || resultado.produtos.length === 0) return null;

  return (
    <section aria-labelledby="parecidos-carrinho-titulo" className="erro-campo mt-8 min-w-0 lg:mt-10">
      <h2 id="parecidos-carrinho-titulo" className="text-h3 text-ink lg:text-[22px] lg:leading-7">
        Produtos parecidos
      </h2>
      <p className="mt-1 text-small text-muted">Outras opções do mesmo tipo do que você escolheu.</p>
      <ul
        tabIndex={0}
        aria-label="Produtos parecidos com os do seu carrinho"
        className="-mx-4 mt-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:-mx-6 md:scroll-px-6 md:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0 [scrollbar-width:thin]"
      >
        {resultado.produtos.map((p) => (
          <li key={p.codigo} className="w-[62%] max-w-[220px] min-w-[160px] shrink-0 snap-start sm:w-[200px]">
            <div className="flex h-full flex-col rounded-card bg-white p-3 ring-1 ring-line transition-shadow hover:shadow-card">
              <Link href={`/produto/${p.slug}`} className="relative block aspect-square overflow-hidden rounded-btn bg-white ring-1 ring-line">
                <FotoProduto src={p.imagem} alt="" temFoto={p.temFoto} compacto sizes="200px" className="p-2" />
              </Link>
              <Link href={`/produto/${p.slug}`} className="mt-3 line-clamp-2 min-h-10 text-[14px] leading-5 font-medium text-ink hover:text-brand">
                {quebravel(p.nome)}
              </Link>
              <p className="mt-1 text-[17px] leading-6 font-extrabold text-ink">{formatarPreco(p.preco)}</p>
              <div className="mt-auto pt-2">
                <ControleCarrinho produto={p} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
