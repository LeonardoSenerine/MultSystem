/*
 * Estilos dos formulários da conta: os mesmos tamanhos do restante do site. Campos de 48 px (`classeCampo` + `h-12`)
 * e botões de 52 px (`min-h-13`), na largura toda; assim campos e botões ficam do mesmo tamanho e alinhados.
 */
const base =
  "inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-btn px-5 text-body font-bold whitespace-nowrap transition-[background-color,border-color,color,transform] active:scale-[0.98] disabled:opacity-60";

export const botaoPrimario = `${base} bg-brand text-white hover:bg-[#263b73]`;
export const botaoSecundario = `${base} border border-line bg-white text-ink hover:border-brand hover:text-brand`;
export const botaoWhatsApp = `${base} bg-whatsapp text-ink hover:bg-[#1fbe5a]`;

/** Link pequeno de texto (Esqueci a senha, Criar conta), com área de toque de 44 px. */
export const linkDeTexto = "inline-flex min-h-11 items-center font-bold text-brand hover:underline";

/** Procura o campo pelo nome e leva o foco até ele (o primeiro campo com erro). */
export function focarCampo(form: HTMLFormElement, nome: string) {
  form.querySelector<HTMLElement>(`[name="${nome}"]`)?.focus();
}

/** Aviso de falha geral do formulário. */
export const avisoDeFalha = "erro-campo rounded-btn bg-red-50 px-4 py-3 text-small text-red-700";
