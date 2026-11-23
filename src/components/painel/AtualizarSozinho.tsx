"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Pede os pedidos de novo a cada 60 segundos (só com a aba do painel visível), para a loja ver pedido novo sem apertar nada. */
export function AtualizarSozinho() {
  const router = useRouter();

  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60_000);
    return () => window.clearInterval(t);
  }, [router]);

  return null;
}
