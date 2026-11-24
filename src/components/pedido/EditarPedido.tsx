"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { EscolherDiaRetirada, NOME_CAMPO_DIA, escolhaDoPedido, retiradaDaEscolha, useDiasDeRetirada, type EscolhaDia } from "@/components/carrinho/EscolherDiaRetirada";
import { TituloDaParte } from "@/components/forms/TituloDaParte";
import { Campo, ariaCampo, classeCampo } from "@/components/forms/campos";
import { EditorDeItens, NOME_CAMPO_ITENS, itensQueFicam, quantidadesIniciais, type Quantidades } from "@/components/pedido/EditorDeItens";
import { useBarraFixa } from "@/lib/barra-fixa";
import { evento } from "@/lib/eventos";
import type { Pedido } from "@/lib/retirada";

/** Eventos entre a barra fixa do celular e este formulário (que vivem em lugares diferentes da página). */
export const EVENTO_ABRIR_EDICAO = "abrir-edicao-pedido";
export const EVENTO_EDICAO_ABERTA = "edicao-pedido-aberta";

type Campos = "digitos" | "itens" | "retirada";
type Erros = Partial<Record<Campos, string>>;

/**
 * "Alterar pedido" na página do cliente (só com o pedido em aguardando ou confirmado). Abre um formulário na própria
 * página: os 4 últimos dígitos do WhatsApp, as quantidades, remover itens, o dia de retirada e a observação.
 * Não dá para acrescentar produtos nem mudar nome ou WhatsApp: para isso, a pessoa fala com a loja.
 */
export function EditarPedido({ pedido }: { pedido: Pedido }) {
  const router = useRouter();
  const id = useId();
  const dias = useDiasDeRetirada();
  const [aberto, setAberto] = useState(false);
  const [quantidades, setQuantidades] = useState<Quantidades>(() => quantidadesIniciais(pedido.itens));
  const [escolha, setEscolha] = useState<EscolhaDia | null>(null);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<{ confirmado: boolean } | null>(null);

  // A escolha inicial depende da lista de dias (que só existe no navegador): até o cliente mexer, vale a do pedido.
  const escolhaAtual = escolha ?? escolhaDoPedido(pedido.retirada, dias);
  const diaAtual = pedido.retirada?.data;

  const formRef = useRef<HTMLFormElement>(null);
  useBarraFixa(aberto);

  const abrir = useCallback(() => {
    setQuantidades(quantidadesIniciais(pedido.itens));
    setEscolha(null);
    setErros({});
    setFalha("");
    setFeito(null);
    setAberto(true);
  }, [pedido.itens]);

  // A barra fixa do celular tem o botão "Alterar pedido": ele pede a abertura por evento.
  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR_EDICAO, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_EDICAO, abrir);
  }, [abrir]);

  // Ao abrir: rola até o formulário (sem animação com "reduzir movimento"), foca o primeiro campo e avisa a barra fixa.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(EVENTO_EDICAO_ABERTA, { detail: aberto }));
    if (!aberto) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Primeiro o foco (sem rolar) e depois a rolagem: focar durante a rolagem suave a interrompe.
    formRef.current?.querySelector<HTMLElement>('[name="digitos"]')?.focus({ preventScroll: true });
    let quadro = requestAnimationFrame(() => {
      quadro = requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" }));
    });
    return () => {
      cancelAnimationFrame(quadro);
      window.dispatchEvent(new CustomEvent(EVENTO_EDICAO_ABERTA, { detail: false }));
    };
  }, [aberto]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Erros = {};
    if (!/^\d{4}$/.test((d.digitos ?? "").trim())) novos.digitos = "Informe os 4 últimos números do WhatsApp do pedido.";
    const itens = itensQueFicam(quantidades);
    if (itens.length === 0) novos.itens = "O pedido precisa ficar com pelo menos 1 item.";
    const retirada = dias ? retiradaDaEscolha(escolhaAtual, dias, diaAtual) : null;
    if (!retirada) novos.retirada = "Escolha o dia da retirada.";
    setErros(novos);
    setFalha("");
    const primeiro = (Object.keys(novos) as Campos[])[0];
    if (primeiro) {
      const nome = primeiro === "retirada" ? NOME_CAMPO_DIA : primeiro === "itens" ? NOME_CAMPO_ITENS : primeiro;
      return form.querySelector<HTMLElement>(`[name="${nome}"]`)?.focus();
    }

    setEnviando(true);
    try {
      const resposta = await fetch(`/api/pedido/${pedido.id}/editar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ digitos: d.digitos.trim(), itens, retirada, observacao: (d.observacao ?? "").trim() }),
      });
      const corpo = (await resposta.json().catch(() => null)) as { ok?: boolean; erro?: string; confirmado?: boolean } | null;
      if (resposta.ok && corpo?.ok) {
        evento("editar_pedido", { codigo: pedido.codigo, status: pedido.status }, true);
        setFeito({ confirmado: Boolean(corpo.confirmado) });
        setAberto(false);
        router.refresh();
        return;
      }
      if (corpo?.erro === "digitos") {
        setErros({ digitos: "Os números não conferem." });
        form.querySelector<HTMLElement>('[name="digitos"]')?.focus();
      } else if (corpo?.erro === "data") {
        setEscolha({ tipo: "escolhido", data: "" });
        setErros({ retirada: "Esse dia não está disponível. Escolha outro." });
        form.querySelector<HTMLElement>(`[name="${NOME_CAMPO_DIA}"]`)?.focus();
      } else if (resposta.status === 429) {
        setFalha("Muitas tentativas com números errados. Tente de novo em alguns minutos ou fale com a loja.");
      } else if (corpo?.erro === "estado") {
        setFalha("O pedido já está pronto ou mudou de estado. Para mudar algo, fale com a loja.");
        router.refresh();
      } else if (corpo?.erro === "nada") {
        setFalha("Nada foi alterado.");
      } else {
        setFalha("Não foi possível salvar a alteração agora. Tente de novo ou fale com a loja.");
      }
    } catch {
      setFalha("Não foi possível salvar a alteração agora. Tente de novo ou fale com a loja.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      {feito && (
        <div role="status" className="erro-campo mb-4 rounded-btn bg-[#e6f6ef] px-4 py-3 text-small text-[#00734c]">
          <p className="font-bold">Pedido atualizado</p>
          {feito.confirmado && <p className="mt-0.5">A loja foi avisada da mudança.</p>}
        </div>
      )}

      {!aberto && (
        <button
          type="button"
          onClick={abrir}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-btn border border-line px-5 max-md:hidden text-[15px] leading-5 font-bold text-ink transition-colors hover:border-brand hover:text-brand"
        >
          <Pencil aria-hidden className="size-4" />
          Alterar pedido
        </button>
      )}

      {aberto && (
        <form ref={formRef} onSubmit={enviar} noValidate className="erro-campo grid scroll-mt-24 gap-4 rounded-card bg-tint p-4">
          <p className="text-small text-ink">
            Você pode mudar quantidades, tirar itens, trocar o dia da retirada e a observação. Para acrescentar produtos ou mudar nome e WhatsApp, fale com a loja.
          </p>

          <TituloDaParte>1. Seus dados</TituloDaParte>
          <Campo id={`${id}-digitos`} rotulo="Últimos 4 números do WhatsApp do pedido" erro={erros.digitos} dica="Serve para confirmar que o pedido é seu.">
            <input
              id={`${id}-digitos`}
              name="digitos"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={4}
              pattern="\d{4}"
              className={`${classeCampo} h-12 max-w-40 tabular-nums`}
              {...ariaCampo(`${id}-digitos`, erros.digitos)}
            />
          </Campo>

          <TituloDaParte>2. Itens do pedido</TituloDaParte>
          <EditorDeItens itens={pedido.itens} quantidades={quantidades} aoMudar={setQuantidades} erro={erros.itens} idErro={`${id}-itens-erro`} />

          <TituloDaParte>3. Dia da retirada</TituloDaParte>
          <EscolherDiaRetirada dias={dias} escolha={escolhaAtual} aoMudar={setEscolha} erro={erros.retirada} diaAtual={diaAtual} />

          <Campo id={`${id}-observacao`} rotulo="Observação" opcional>
            <textarea id={`${id}-observacao`} name="observacao" rows={2} maxLength={500} defaultValue={pedido.observacao ?? ""} className={`${classeCampo} resize-y py-3`} />
          </Campo>

          {falha && (
            <p role="alert" className="erro-campo rounded-btn bg-red-50 px-4 py-3 text-small text-red-700">
              {falha}
            </p>
          )}

          {/* No celular os botões ficam presos ao rodapé enquanto o formulário está aberto. */}
          <div className="z-30 flex gap-2 max-md:sticky max-md:bottom-0 max-md:-mx-4 max-md:border-t max-md:border-line max-md:bg-tint max-md:px-4 max-md:pt-3 max-md:pb-[calc(0.75rem_+_env(safe-area-inset-bottom))]">
            <button
              type="submit"
              disabled={enviando}
              className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-btn bg-brand px-3 py-2 text-center text-[15px] leading-5 font-bold text-white sm:flex-none transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98] disabled:opacity-60"
            >
              {enviando ? "Salvando…" : "Salvar alterações"}
            </button>
            <button
              type="button"
              disabled={enviando}
              onClick={() => setAberto(false)}
              className="inline-flex min-h-12 items-center justify-center rounded-btn border border-line bg-white px-5 text-body font-bold text-ink transition-colors hover:border-brand hover:text-brand"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
