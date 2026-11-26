"use client";

import { Clock, Store } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { avisarCarrinhoFinalizado } from "@/components/carrinho/SincronizarCarrinho";
import { EscolherDiaRetirada, NOME_CAMPO_DIA, retiradaDaEscolha, useDiasDeRetirada, useMinutoAtual, type EscolhaDia } from "@/components/carrinho/EscolherDiaRetirada";
import { TituloDaParte } from "@/components/forms/TituloDaParte";
import { Campo, ariaCampo, classeCampo, mascararTelefone } from "@/components/forms/campos";
import { sairAction } from "@/lib/conta-actions";
import { definirConta, useConta } from "@/lib/conta-cliente";
import { formatarWhatsapp } from "@/lib/conta-regras";
import { useBarraFixa } from "@/lib/barra-fixa";
import { useCadastro } from "@/lib/cadastro";
import { esvaziarCarrinho, totalDoCarrinho, unidadesNoCarrinho, type ItemCarrinho } from "@/lib/carrinho";
import { evento } from "@/lib/eventos";
import { formatarPreco } from "@/lib/formato";
import { avisoDoPedido, type AvisoDoPedido, type RetiradaPedido } from "@/lib/retirada";

/** O que a tela de sucesso precisa mostrar (vem da resposta de POST /api/retirada). */
export type PedidoFeito = { id: string; codigo: string; aviso: Pick<AvisoDoPedido, "titulo" | "texto">; retirada: RetiradaPedido };

type Campos = "nome" | "whatsapp" | "email" | "retirada" | "aceite";
type Erros = Partial<Record<Campos, string>>;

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
  const { conta } = useConta();
  // Minuto atual (estável dentro do minuto): a prévia do aviso e a lista de dias acompanham a hora sem piscar.
  const minuto = useMinutoAtual();
  const dias = useDiasDeRetirada();
  const [escolha, setEscolha] = useState<EscolhaDia>({ tipo: "proximo-dia-util", data: "" });
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // O botão de enviar fica preso ao rodapé no celular enquanto o bloco está aberto: avisa o aviso de cookies e o
  // botão flutuante do WhatsApp para subirem e não ficarem por cima dele.
  useBarraFixa(aberto);

  // No celular, ao abrir o bloco: rola até ele (sem animação se a pessoa pediu "reduzir movimento") e foca o nome.
  useEffect(() => {
    if (!aberto || !window.matchMedia("(max-width: 767px)").matches) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Primeiro o foco (sem rolar) e depois a rolagem: focar durante a rolagem suave a interrompe.
    formRef.current?.querySelector<HTMLElement>('[name="nome"]')?.focus({ preventScroll: true });
    // Espera o formulário ser pintado (dois quadros): rolar no mesmo instante em que ele nasce é ignorado pelo navegador.
    let quadro = requestAnimationFrame(() => {
      quadro = requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" }));
    });
    return () => cancelAnimationFrame(quadro);
  }, [aberto]);

  // A prévia só existe no navegador (usa a hora de agora).
  const previa = minuto ? avisoDoPedido(new Date(minuto * 60_000)) : null;
  const unidades = unidadesNoCarrinho(itens);
  const total = totalDoCarrinho(itens);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Erros = {};
    // Conectado: nome e WhatsApp são os da conta (só leitura); o servidor também usa os da conta.
    const nome = conta ? conta.nome : (d.nome ?? "").trim();
    const whatsappDoCliente = conta ? formatarWhatsapp(conta.whatsapp) : (d.whatsapp ?? "").trim();
    if (!conta && nome.length < 2) novos.nome = "Informe seu nome.";
    if (!conta && whatsappDoCliente.replace(/\D/g, "").length < 10) novos.whatsapp = "Informe o WhatsApp com DDD.";
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) novos.email = "Informe um e-mail válido ou deixe em branco.";
    const retirada = dias ? retiradaDaEscolha(escolha, dias) : null;
    if (!retirada) novos.retirada = "Escolha o dia da retirada.";
    if (d.aceite !== "on") novos.aceite = "Marque a autorização para enviar o pedido.";
    setErros(novos);
    setFalha("");
    const primeiro = Object.keys(novos)[0];
    if (primeiro) return form.querySelector<HTMLElement>(`[name="${primeiro === "retirada" ? NOME_CAMPO_DIA : primeiro}"]`)?.focus();

    setEnviando(true);
    try {
      const resposta = await fetch("/api/retirada", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente: { nome, whatsapp: whatsappDoCliente, email: d.email.trim() },
          itens: itens.map((i) => ({ codigo: i.codigo, nome: i.nome, quantidade: i.quantidade, preco: i.preco })),
          observacao: d.observacao.trim() || undefined,
          retirada,
          aceite: true,
        }),
      });
      const corpo = (await resposta.json().catch(() => null)) as ({ ok: true } & PedidoFeito) | null;
      if (resposta.status === 422 && (corpo as { erro?: string } | null)?.erro === "data") {
        // O dia deixou de valer: a lista é recalculada e a pessoa escolhe de novo.
        setEscolha({ tipo: "escolhido", data: "" });
        setErros({ retirada: "Esse dia não está disponível. Escolha outro." });
        form.querySelector<HTMLElement>(`[name="${NOME_CAMPO_DIA}"]`)?.focus();
        return;
      }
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
      aoConcluir({ id: corpo.id, codigo: corpo.codigo, aviso: corpo.aviso, retirada: corpo.retirada });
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
        <form ref={formRef} id={`${id}-bloco`} onSubmit={enviar} noValidate className="erro-campo mt-4 grid scroll-mt-24 gap-3 rounded-card bg-tint p-4">
          <p className="text-small text-ink">Reserve o pedido pelo site e pague na loja, na hora de retirar.</p>

          <TituloDaParte>1. Seus dados</TituloDaParte>

          {conta ? (
            <div className="rounded-btn bg-white px-4 py-3 ring-1 ring-line">
              <dl className="grid gap-1 text-body">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="text-small font-semibold text-muted">Seu nome</dt>
                  <dd className="font-bold text-ink [overflow-wrap:anywhere]">{conta.nome}</dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="text-small font-semibold text-muted">WhatsApp</dt>
                  <dd className="font-bold text-ink tabular-nums">{formatarWhatsapp(conta.whatsapp)}</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={async () => {
                  await sairAction();
                  definirConta(null);
                }}
                className="mt-1 inline-flex min-h-11 items-center text-small font-bold text-brand underline-offset-2 hover:underline"
              >
                Não é você? Sair
              </button>
            </div>
          ) : (
            <>
              <Campo id={`${id}-nome`} rotulo="Seu nome" erro={erros.nome}>
                <input
                  id={`${id}-nome`}
                  name="nome"
                  autoComplete="name"
                  enterKeyHint="next"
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
                  enterKeyHint="next"
                  placeholder="(11) 99999-9999"
                  defaultValue={cadastro?.whatsapp ?? ""}
                  onInput={(e) => mascararTelefone(e.currentTarget)}
                  className={`${classeCampo} h-12`}
                  {...ariaCampo(`${id}-whatsapp`, erros.whatsapp)}
                />
              </Campo>
              <p className="text-small text-muted">
                Tem conta?{" "}
                <Link href="/conta/entrar?proximo=/carrinho" className="font-bold text-brand hover:underline">
                  Entrar
                </Link>{" "}
                para os pedidos ficarem guardados.
              </p>
            </>
          )}
          <Campo id={`${id}-email`} rotulo="E-mail" opcional erro={erros.email}>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              enterKeyHint="next"
              defaultValue={cadastro?.email ?? ""}
              className={`${classeCampo} h-12`}
              {...ariaCampo(`${id}-email`, erros.email)}
            />
          </Campo>
          <Campo id={`${id}-observacao`} rotulo="Observação" opcional>
            <textarea id={`${id}-observacao`} name="observacao" rows={2} maxLength={500} className={`${classeCampo} resize-y py-3`} />
          </Campo>

          <TituloDaParte>2. Dia da retirada</TituloDaParte>
          <EscolherDiaRetirada dias={dias} escolha={escolha} aoMudar={setEscolha} erro={erros.retirada} />

          <TituloDaParte>3. Confirmar</TituloDaParte>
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

          <p className="text-small font-semibold text-ink">
            {unidades} {unidades === 1 ? "item" : "itens"} · {formatarPreco(total)} · pagamento na loja
            <span className="mt-0.5 block font-medium text-muted">Preços e estoque são confirmados pela loja.</span>
          </p>

          {falha && (
            <p role="alert" className="erro-campo rounded-btn bg-red-50 px-4 py-3 text-small text-red-700">
              {falha}
            </p>
          )}

          {/* No celular fica preso ao rodapé (com a área segura do iPhone) enquanto o bloco está na tela. */}
          <div className="z-30 grid max-md:sticky max-md:bottom-0 max-md:-mx-4 max-md:border-t max-md:border-line max-md:bg-tint max-md:px-4 max-md:pt-3 max-md:pb-[calc(0.75rem_+_env(safe-area-inset-bottom))]">
            <button
              type="submit"
              disabled={enviando}
              className="inline-flex min-h-13 items-center justify-center rounded-btn bg-brand px-5 text-body font-bold whitespace-nowrap text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98] disabled:opacity-60 max-md:px-3"
            >
              {enviando ? "Enviando pedido…" : `Enviar pedido de retirada · ${formatarPreco(total)}`}
            </button>
          </div>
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
