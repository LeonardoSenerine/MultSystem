import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormularioLogin } from "@/components/painel/FormularioLogin";
import { painelLogado } from "@/lib/painel-auth";

export const metadata: Metadata = {
  title: "Entrar no painel",
  robots: { index: false, follow: false },
};

/** Quem já está logado vai direto para a lista de pedidos. O cookie é lido dentro do Suspense. */
async function Conteudo() {
  if (await painelLogado()) redirect("/painel");
  return <FormularioLogin />;
}

export default function LoginPainelPage() {
  return (
    <div className="bg-tint">
      <div className="container-site py-12 lg:py-20">
        <div className="mx-auto max-w-md rounded-card bg-white p-6 ring-1 ring-line lg:p-8">
          <h1 className="text-h3 text-ink">Painel de pedidos</h1>
          <p className="mt-1 text-body text-muted">Acesso da equipe da loja.</p>
          <Suspense fallback={<div aria-busy="true" className="mt-6 h-40 animate-pulse rounded-btn bg-tint" />}>
            <Conteudo />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
