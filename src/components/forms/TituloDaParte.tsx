import type { ReactNode } from "react";

/** Título de cada parte dos formulários de pedido ("1. Seus dados", "2. Dia da retirada", "3. Confirmar"): mesmo estilo em todos. */
export function TituloDaParte({ children }: { children: ReactNode }) {
  return <h3 className="mt-1 text-small font-extrabold tracking-wide text-brand uppercase first:mt-0">{children}</h3>;
}
