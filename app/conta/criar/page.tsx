import type { Metadata } from "next";
import { Suspense } from "react";
import { CartaoDaConta } from "@/components/conta/CartaoDaConta";
import { FormularioCriar } from "@/components/conta/FormularioCriar";
import { destinoSeguro } from "@/lib/conta-regras";

export const metadata: Metadata = {
  title: "Criar conta",
  robots: { index: false, follow: false },
};

type Propriedades = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Formulario({ searchParams }: Propriedades) {
  const { proximo } = await searchParams;
  return <FormularioCriar destino={destinoSeguro(typeof proximo === "string" ? proximo : undefined)} />;
}

export default function CriarContaPage(props: Propriedades) {
  return (
    <CartaoDaConta titulo="Criar conta" subtitulo="Guarde seus pedidos na sua conta, mesmo se limpar os dados do navegador.">
      <Suspense fallback={<div aria-busy="true" className="mt-6 h-96 animate-pulse rounded-btn bg-tint" />}>
        <Formulario searchParams={props.searchParams} />
      </Suspense>
    </CartaoDaConta>
  );
}
