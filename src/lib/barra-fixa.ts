"use client";

import { useEffect } from "react";

/** Altura reservada (px) para a barra fixa do rodapé no celular: botão com 48 px, respiro e a borda. */
export const ALTURA_BARRA_FIXA = 80;

let usos = 0;

/**
 * Avisa o resto da página que há uma barra fixa no rodapé do celular (a da página do pedido, o botão de enviar do
 * carrinho). Enquanto `ativa`, a variável CSS `--barra-fixa` vale a altura dela, e o aviso de cookies e o botão
 * flutuante do WhatsApp sobem esse tanto (só no celular) para não ficarem por cima; o botão flutuante do WhatsApp some enquanto a barra está na tela
 * (`html[data-barra-fixa]`, regra em globals.css). Vários componentes podem
 * pedir ao mesmo tempo: a variável só sai quando o último deixa de usar.
 */
export function useBarraFixa(ativa: boolean) {
  useEffect(() => {
    if (!ativa) return;
    usos += 1;
    document.documentElement.style.setProperty("--barra-fixa", `${ALTURA_BARRA_FIXA}px`);
    document.documentElement.dataset.barraFixa = "true";
    return () => {
      usos -= 1;
      if (usos <= 0) {
        usos = 0;
        document.documentElement.style.removeProperty("--barra-fixa");
        delete document.documentElement.dataset.barraFixa;
      }
    };
  }, [ativa]);
}
