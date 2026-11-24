import type { Metadata } from "next";
import { Migalhas } from "@/components/Migalhas";
import { MeusPedidos } from "@/components/meus-pedidos/MeusPedidos";
import { getContato } from "@/lib/dados";

export const metadata: Metadata = {
  title: "Meus pedidos",
  description: "Os pedidos de retirada que você fez neste aparelho.",
  robots: { index: false, follow: false },
};

/** Lista dos pedidos de retirada feitos neste aparelho (sem login): o conteúdo vem do navegador e do servidor de pedidos. */
export default function MeusPedidosPage() {
  const contato = getContato();
  return (
    <div className="bg-tint">
      <div className="container-site min-h-[60vh] pt-4 pb-16 lg:pt-6 lg:pb-24">
        <Migalhas itens={[{ nome: "Início", href: "/" }, { nome: "Meus pedidos" }]} />
        <h1 className="mt-1 mb-6 text-[26px] leading-8 font-extrabold tracking-tight text-ink lg:mt-2 lg:mb-8 lg:text-[34px] lg:leading-[42px]">Meus pedidos</h1>
        <MeusPedidos whatsapp={contato.whatsapp} />
      </div>
    </div>
  );
}
