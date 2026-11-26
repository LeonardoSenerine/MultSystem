import type { Metadata } from "next";
import { Suspense } from "react";
import { CartaoDaConta } from "@/components/conta/CartaoDaConta";
import { FormularioEntrar } from "@/components/conta/FormularioEntrar";
import { destinoSeguro } from "@/lib/conta-regras";

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: false },
};

type Propriedades = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Formulario({ searchParams }: Propriedades) {
  const { proximo } = await searchParams;
  return <FormularioEntrar destino={destinoSeguro(typeof proximo === "string" ? proximo : undefined)} />;
}

export default function EntrarPage(props: Propriedades) {
  return (
    <CartaoDaConta titulo="Entrar" subtitulo="Use o WhatsApp e a senha da sua conta.">
      <Suspense fallback={<div aria-busy="true" className="mt-6 h-64 animate-pulse rounded-btn bg-tint" />}>
        <Formulario searchParams={props.searchParams} />
      </Suspense>
    </CartaoDaConta>
  );
}
