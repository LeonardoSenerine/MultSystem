import type { Metadata } from "next";
import { Suspense } from "react";
import { CartaoDaConta } from "@/components/conta/CartaoDaConta";
import { MinhaConta } from "@/components/conta/MinhaConta";
import { exigirConta } from "@/lib/conta-auth";
import { paraCliente } from "@/lib/contas-api";
import { getContato } from "@/lib/dados";

export const metadata: Metadata = {
  title: "Minha conta",
  robots: { index: false, follow: false },
};

/** Só conectado: sem sessão válida, o proxy e a própria página levam para /conta/entrar. A conta lida aqui nunca vai inteira para o navegador. */
async function Conteudo() {
  const conta = await exigirConta();
  return <MinhaConta conta={paraCliente(conta)} whatsappLoja={getContato().whatsapp} />;
}

export default function MinhaContaPage() {
  return (
    <CartaoDaConta titulo="Minha conta" largura="max-w-xl">
      <div className="mt-6">
        <Suspense fallback={<div aria-busy="true" aria-label="Carregando sua conta" className="h-96 animate-pulse rounded-btn bg-tint" />}>
          <Conteudo />
        </Suspense>
      </div>
    </CartaoDaConta>
  );
}
