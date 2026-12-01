import type { Metadata } from "next";
import { PaginaRetirada } from "@/components/carrinho/PaginaRetirada";
import { Migalhas } from "@/components/Migalhas";

export const metadata: Metadata = {
  title: "Pedido de retirada",
  robots: { index: false },
};

export default function RetiradaPage() {
  return (
    <div className="bg-tint">
      <div className="container-site pt-4 pb-16 lg:pt-6 lg:pb-24">
        <Migalhas itens={[{ nome: "Início", href: "/" }, { nome: "Carrinho", href: "/carrinho" }, { nome: "Retirada na loja" }]} />
        <h1 className="mt-1 mb-2 text-[26px] leading-8 font-extrabold tracking-tight text-ink lg:mt-2 lg:text-[34px] lg:leading-[42px]">Pedido de retirada</h1>
        <p className="mb-6 max-w-[60ch] text-body text-muted lg:mb-8">Reserve pelo site e pague na loja, na hora de retirar. A loja confirma e avisa pelo WhatsApp.</p>
        <PaginaRetirada />
      </div>
    </div>
  );
}
