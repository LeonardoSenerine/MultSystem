import type { ReactNode } from "react";

/** A caixa branca das páginas da conta (criar, entrar, esqueci, minha conta), no mesmo estilo do login do painel. */
export function CartaoDaConta({ titulo, subtitulo, largura = "max-w-md", children }: { titulo: string; subtitulo?: string; largura?: string; children: ReactNode }) {
  return (
    <div className="bg-tint">
      <div className="container-site min-h-[60vh] py-10 lg:py-16">
        <div className={`mx-auto ${largura} rounded-card bg-white p-5 ring-1 ring-line sm:p-6 lg:p-8`}>
          <h1 className="text-h3 text-ink">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-body text-muted">{subtitulo}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
