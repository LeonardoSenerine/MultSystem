"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { entrar, type EstadoLogin } from "@/lib/painel-actions";
import { Campo, ariaCampo, classeCampo } from "@/components/forms/campos";

const inicial: EstadoLogin = {};

/** Senha única da loja. Se errar, a mensagem aparece abaixo do campo (com role="alert"). */
export function FormularioLogin() {
  const [estado, acao, enviando] = useActionState(entrar, inicial);
  const id = useId();
  const [visivel, setVisivel] = useState(false);

  return (
    <form action={acao} className="mt-6 grid gap-4">
      <Campo id={`${id}-senha`} rotulo="Senha" erro={estado.erro}>
        <div className="relative">
          <input
            id={`${id}-senha`}
            name="senha"
            type={visivel ? "text" : "password"}
            autoComplete="current-password"
            required
            autoFocus
            className={`${classeCampo} h-12 pr-12`}
            {...ariaCampo(`${id}-senha`, estado.erro)}
          />
          <button
            type="button"
            onClick={() => setVisivel((v) => !v)}
            aria-label={visivel ? "Esconder a senha" : "Mostrar a senha"}
            aria-pressed={visivel}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted transition-colors hover:text-brand"
          >
            {visivel ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        </div>
      </Campo>
      <button
        type="submit"
        disabled={enviando}
        className="inline-flex min-h-12 items-center justify-center rounded-btn bg-brand px-5 font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98] disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
