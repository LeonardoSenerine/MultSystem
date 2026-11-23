"use client";

import { Clock, Store } from "lucide-react";
import Link from "next/link";
import { useId, useState, useSyncExternalStore, type FormEvent } from "react";
import { avisarCarrinhoFinalizado } from "@/components/carrinho/SincronizarCarrinho";
import { Campo, ariaCampo, classeCampo, mascararTelefone } from "@/components/forms/campos";
import { useCadastro } from "@/lib/cadastro";
import { esvaziarCarrinho, totalDoCarrinho, unidadesNoCarrinho, type ItemCarrinho } from "@/lib/carrinho";
import { evento } from "@/lib/eventos";
import { avisoDoPedido, type AvisoDoPedido } from "@/lib/retirada";

/** O que a tela de sucesso precisa mostrar (vem da resposta de POST /api/retirada). */
export type PedidoFeito = { id: string; codigo: string; aviso: Pick<AvisoDoPedido, "titulo" | "texto"> };

type Campos = "nome" | "whatsapp" | "email" | "aceite";
type Erros = Partial<Record<Campos, string>>;

// Minuto atual (estável dentro do minuto), para a prévia do aviso acompanhar a hora sem piscar. No servidor vale 0.
const assinar = (avisar: () => void) => {
  const t = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(t);
};
const minutoAtual = () => Math.floor(Date.now() / 60_000);
const noServidor = () => 0;

const MENSAGEM_ERRO: Record<number, string> = {
  503: "Retirada indisponível no momento, finalize pelo WhatsApp.",
  429: "Muitos pedidos em pouco tempo. Tente de novo em alguns minutos ou finalize pelo WhatsApp.",
};

/**
 * "Retirar na loja" no resumo do carrinho: o botão abre, sem modal, um bloco com nome, WhatsApp, e-mail e
 * observação. Ao enviar, cria o pedido (POST /api/retirada) e avisa a página do carrinho pelo `aoConcluir`,
 * que mostra a tela de sucesso. O carrinho só é esvaziado depois do pedido criado.
 */
export function RetirarNaLoja({ itens, aoConcluir }: { itens: ItemCarrinho[]; aoConcluir: (pedido: PedidoFeito) => void }) {
  const cadastro = useCadastro();
  const minuto = useSyncExternalStore(assinar, minutoAtual, noServidor);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const id = useId();

  // A prévia só existe no navegador (usa a hora de agora).
  const previa = minuto ? avisoDoPedido(new Date(minuto * 60_000)) : null;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Erros = {};
    if (d.nome.trim().length < 2) novos.nome = "Informe seu nome.";
    if (d.whatsapp.replace(/\D/g, "").length < 10) novos.whatsapp = "Informe o WhatsApp com DDD.";
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) novos.email = "Informe um e-mail válido ou deixe em branco.";
    if (d.aceite !== "on") novos.aceite = "Marque a autorização para enviar o pedido.";
    setErros(novos);
    setFalha("");
    const primeiro = Object.keys(novos)[0];
    if (primeiro) return form.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus();

    setEnviando(true);
    try {
      const resposta = await fetch("/api/retirada", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente: { nome: d.nome.trim(), whatsapp: d.whatsapp.trim(), email: d.email.trim() },
          itens: itens.map((i) => ({ codigo: i.codigo, nome: i.nome, quantidade: i.quantidade, preco: i.preco })),
          observacao: d.observacao.trim() || undefined,
          aceite: true,
        }),
      });
      const corpo = (await resposta.json().catch(() => null)) as ({ ok: true } & PedidoFeito) | null;
      if (!resposta.ok || !corpo?.ok) {
        setFalha(MENSAGEM_ERRO[resposta.status] ?? "Não foi possível enviar o pedido agora. Tente de novo ou finalize pelo WhatsApp.");
        return;
      }
      evento(
        "pedido_retirada",
        { unidades: unidadesNoCarrinho(itens), total: Math.round(totalDoCarrinho(itens)), aviso: previa?.tipo, codigo: corpo.codigo },
        true,
      );
      // Antes de esvaziar: avisarCarrinhoFinalizado lê os itens do carrinho.
      avisarCarrinhoFinalizado(cadastro, "retirada");
      esvaziarCarrinho();
      aoConcluir({ id: corpo.id, codigo: corpo.codigo, aviso: corpo.aviso });
    } catch {
      setFalha("Não foi possível enviar o pedido agora. Tente de novo ou finalize pelo WhatsApp.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={`${id}-bloco`}
        onClick={() => setAberto((a) => !a)}
        className={`inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-btn px-5 text-body font-bold transition-[background-color,border-color,color,transform] active:scale-[0.98] ${
          aberto ? "border border-brand bg-white text-brand" : "bg-brand text-white hover:bg-[#263b73]"
        }`}
      >
        <Store aria-hidden className="size-5" />
        Retirar na loja
      </button>

      {aberto && (
        <form id={`${id}-bloco`} onSubmit={enviar} noValidate className="erro-campo mt-4 grid gap-3 rounded-card bg-tint p-4">
          <p className="text-small text-ink">Reserve o pedido pelo site e pague na loja, na hora de retirar.</p>

          <Campo id={`${id}-nome`} rotulo="Seu nome" erro={erros.nome}>
            <input
              id={`${id}-nome`}
              name="nome"
              autoComplete="name"
              defaultValue={cadastro?.nome ?? ""}
              className={`${classeCampo} h-12`}
              {...ariaCampo(`${id}-nome`, erros.nome)}
            />
          </Campo>
          <Campo id={`${id}-whatsapp`} rotulo="WhatsApp com DDD" erro={erros.whatsapp}>
            <input
              id={`${id}-whatsapp`}
              name="whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(11) 99999-9999"
              defaultValue={cadastro?.whatsapp ?? ""}
              onInput={(e) => mascararTelefone(e.currentTarget)}
              className={`${classeCampo} h-12`}
              {...ariaCampo(`${id}-whatsapp`, erros.whatsapp)}
            />
          </Campo>
          <Campo id={`${id}-email`} rotulo="E-mail" opcional erro={erros.email}>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={cadastro?.email ?? ""}
              className={`${classeCampo} h-12`}
              {...ariaCampo(`${id}-email`, erros.email)}
            />
          </Campo>
          <Campo id={`${id}-observacao`} rotulo="Observação" opcional>
            <textarea id={`${id}-observacao`} name="observacao" rows={2} maxLength={500} className={`${classeCampo} resize-y py-3`} />
          </Campo>

          <div>
            <label htmlFor={`${id}-aceite`} className="flex min-h-11 cursor-pointer items-start gap-3 text-small text-ink">
              <input
                id={`${id}-aceite`}
                name="aceite"
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-brand"
                {...ariaCampo(`${id}-aceite`, erros.aceite)}
              />
              <span>Autorizo a Multsystems a falar comigo pelo WhatsApp sobre este pedido</span>
            </label>
            {erros.aceite && (
              <p id={`${id}-aceite-erro`} role="alert" className="erro-campo mt-1.5 text-small text-red-700">
                {erros.aceite}
              </p>
            )}
          </div>

          {previa && (
            <div className="flex items-start gap-3 rounded-btn bg-white px-4 py-3 ring-1 ring-line">
              <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
              <div>
                <p className="text-small font-bold text-ink">Se você enviar agora</p>
                <p className="mt-1 text-small text-ink">{previa.texto}</p>
              </div>
            </div>
          )}

          <p className="text-small font-semibold text-ink">Pagamento na loja, na retirada. Preços e estoque são confirmados pela loja.</p>

          {falha && (
            <p role="alert" className="erro-campo rounded-btn bg-red-50 px-4 py-3 text-small text-red-700">
              {falha}
            </p>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="inline-flex min-h-13 items-center justify-center rounded-btn bg-brand px-5 text-body font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98] disabled:opacity-60"
          >
            {enviando ? "Enviando pedido…" : "Enviar pedido de retirada"}
          </button>
          <p className="text-[13px] leading-[18px] text-muted">
            Veja como tratamos seus dados na{" "}
            <Link href="/privacidade" className="font-bold text-brand hover:underline">
              Política de Privacidade
            </Link>
            .
          </p>
        </form>
      )}
    </div>
  );
}
