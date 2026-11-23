"use client";

import Link from "next/link";
import { CalendarX2, MessageCircle, ShoppingBag, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useSabadoAberto } from "@/components/loja/HorarioTexto";

/** Até quando o aviso aparece: 31/12/2026 às 23:59 (horário de Brasília, UTC-3). Depois some sozinho. */
const AVISO_ATE = Date.UTC(2027, 0, 1, 2, 59);
/** Uma vez por visita: guardado na sessão do navegador (fechou a aba, aparece de novo na próxima visita). */
const CHAVE = "aviso-sabado-visto";
const SO_CELULAR = "(max-width: 767px)";

/**
 * Aviso (só no celular) de que a loja deixa de abrir aos sábados a partir de 14/12/2026 e de que o site
 * continua: pedido para retirada e os canais de atendimento. Aparece uma vez a cada visita, um pouco depois
 * de a página abrir, e fecha com "Entendi", com o X, com Esc ou tocando fora.
 */
export function AvisoSabado() {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  // Antes do corte (até 12/12) o texto fala no futuro. Mesmo hook do horário: servidor e navegador não divergem.
  const antes = useSabadoAberto();

  useEffect(() => {
    if (Date.now() > AVISO_ATE || !window.matchMedia(SO_CELULAR).matches) return;
    try {
      if (sessionStorage.getItem(CHAVE)) return;
    } catch {
      // Sem acesso ao armazenamento (navegação privada etc.): mostra mesmo assim.
    }
    const t = window.setTimeout(() => setAberto(true), 900);
    return () => window.clearTimeout(t);
  }, []);

  const fechar = useCallback(() => {
    setAberto(false);
    try {
      sessionStorage.setItem(CHAVE, "1");
    } catch {}
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const html = document.documentElement;
    const anterior = html.style.overflow;
    html.style.overflow = "hidden";
    const t = window.setTimeout(() => botao.current?.focus(), 80);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", esc);
    return () => {
      html.style.overflow = anterior;
      window.clearTimeout(t);
      window.removeEventListener("keydown", esc);
    };
  }, [aberto, fechar]);

  return (
    <div
      data-open={aberto}
      inert={!aberto}
      className="modal-fundo fixed inset-0 z-[70] flex items-end justify-center bg-navy/50 md:hidden"
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-texto`}
        className="modal-caixa relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[24px] bg-white p-6 text-ink"
        style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar aviso"
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-muted transition-colors hover:bg-tint hover:text-ink"
        >
          <X aria-hidden className="size-5" />
        </button>

        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-brand/10 text-brand">
          <CalendarX2 className="size-6" />
        </span>
        <p className="mt-4 text-eyebrow text-brand">Novo horário</p>
        <h2 id={`${id}-titulo`} className="mt-1 pr-10 text-[24px] leading-8 font-extrabold tracking-tight text-balance">
          {antes ? "A partir de 14/12, não abrimos aos sábados" : "Não abrimos mais aos sábados"}
        </h2>
        <p id={`${id}-texto`} className="mt-2 text-body text-muted">
          {antes ? "O atendimento na loja passa a ser" : "O atendimento na loja é"} de <strong className="text-ink">segunda a sexta, das 8h às 17h30</strong>.
          O site continua com você todos os dias:
        </p>

        <ul className="mt-5 grid gap-3">
          <li className="flex gap-3 rounded-card bg-tint p-4">
            <ShoppingBag aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            <span className="text-small">
              <strong className="block text-ink">Pedido para retirada na loja</strong>
              Monte o carrinho, escolha &ldquo;Retirar na loja&rdquo; e avisamos pelo WhatsApp quando estiver pronto.
            </span>
          </li>
          <li className="flex gap-3 rounded-card bg-tint p-4">
            <MessageCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            <span className="text-small">
              <strong className="block text-ink">WhatsApp, telefone e e-mail</strong>
              Mande sua mensagem quando quiser: respondemos no horário de atendimento.
            </span>
          </li>
        </ul>

        <div className="mt-6 grid gap-3">
          <button
            ref={botao}
            type="button"
            onClick={fechar}
            className="inline-flex min-h-12 items-center justify-center rounded-btn bg-brand px-5 font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98]"
          >
            Entendi
          </button>
          <Link
            href="/contato"
            onClick={fechar}
            className="inline-flex min-h-11 items-center justify-center font-bold text-brand hover:underline"
          >
            Ver nossos canais de atendimento
          </Link>
        </div>
      </div>
    </div>
  );
}
