"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { PedidoFeito } from "@/components/carrinho/RetirarNaLoja";

/** Tela de sucesso do pedido de retirada: código, o que acontece agora e o link do acompanhamento. */
export function SucessoRetirada({ pedido }: { pedido: PedidoFeito }) {
  const titulo = useRef<HTMLHeadingElement>(null);

  // Leva o foco (e o leitor de tela) para o resultado.
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  return (
    <div className="erro-campo mx-auto max-w-xl rounded-card bg-white p-6 ring-1 ring-line lg:p-10">
      <CircleCheck aria-hidden className="size-12 text-[#00875a]" />
      <h2 ref={titulo} tabIndex={-1} className="mt-4 text-h2 text-ink outline-none">
        Pedido {pedido.codigo} enviado
      </h2>
      <p className="mt-1 text-small font-semibold text-muted">Guarde este código: é o número do seu pedido.</p>

      <div role="status" className="mt-5 rounded-btn bg-tint px-4 py-3">
        <p className="text-small font-bold text-ink">{pedido.aviso.titulo}</p>
        <p className="mt-1 text-body text-ink">{pedido.aviso.texto}</p>
      </div>
      <p className="mt-4 text-body text-muted">Pagamento na loja, na retirada. Preços e estoque são confirmados pela loja.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link
          href={`/pedido/${pedido.id}`}
          className="inline-flex min-h-13 items-center justify-center rounded-btn bg-brand px-6 text-body font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98]"
        >
          Acompanhar pedido
        </Link>
        <Link
          href="/produtos"
          className="inline-flex min-h-13 items-center justify-center rounded-btn border border-line px-6 text-body font-bold text-ink transition-colors hover:border-brand hover:text-brand"
        >
          Continuar comprando
        </Link>
      </div>
    </div>
  );
}
