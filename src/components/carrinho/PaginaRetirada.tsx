"use client";

import { ChevronDown, CircleCheck, Clock, LoaderCircle, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { EscolherDiaRetirada, NOME_CAMPO_DIA, retiradaDaEscolha, useDiasDeRetirada, useMinutoAtual, type EscolhaDia } from "@/components/carrinho/EscolherDiaRetirada";
import { avisarCarrinhoFinalizado } from "@/components/carrinho/SincronizarCarrinho";
import { FotoProduto } from "@/components/catalogo/FotoProduto";
import { Campo, ariaCampo, classeCampo } from "@/components/forms/campos";
import { TituloDaParte } from "@/components/forms/TituloDaParte";
import { useBarraFixa } from "@/lib/barra-fixa";
import { useCadastro } from "@/lib/cadastro";
import { esvaziarCarrinho, totalDoCarrinho, unidadesNoCarrinho, useCarrinho, type ItemCarrinho } from "@/lib/carrinho";
import { sairAction } from "@/lib/conta-actions";
import { definirConta, useConta } from "@/lib/conta-cliente";
import { formatarWhatsapp } from "@/lib/conta-regras";
import { evento } from "@/lib/eventos";
import { formatarPreco, parcelamento, quebravel } from "@/lib/formato";
import { useHidratado } from "@/lib/loja-local";
import { registrarPedido } from "@/lib/meus-pedidos";
import { avisoDoPedido } from "@/lib/retirada";
import {
  MENSAGENS_RETIRADA,
  apagarRascunho,
  formatarTelefoneDigitado,
  guardarRascunho,
  lerRascunho,
  listaEmPalavras,
  validarRetirada,
  type CampoRetirada,
} from "@/lib/retirada-form";

const MENSAGEM_ERRO: Record<number, string> = {
  503: "Retirada indisponível no momento, finalize pelo WhatsApp.",
  429: "Muitos pedidos em pouco tempo. Tente de novo em alguns minutos ou finalize pelo WhatsApp.",
};
const FALHA_GERAL = "Não foi possível enviar o pedido agora. Seus dados continuam aqui: tente de novo ou finalize pelo WhatsApp.";

/** O armazenamento da aba (some ao fechar a aba). Pode estar bloqueado: então não há rascunho, e o resto funciona igual. */
function armazenamentoDaAba(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Cartão branco de cada parte do formulário. */
const cartao = "min-w-0 rounded-card bg-white p-5 ring-1 ring-line lg:p-6";

/** Itens do pedido e total: o mesmo bloco no resumo do celular (que abre e fecha) e no resumo ao lado, no computador. */
function ListaDoResumo({ itens, total }: { itens: ItemCarrinho[]; total: number }) {
  const unidades = unidadesNoCarrinho(itens);
  return (
    <>
      <ul className="divide-y divide-line">
        {itens.map((i) => (
          <li key={i.codigo} className="flex items-start gap-3 py-3">
            <span className="relative block size-14 shrink-0 overflow-hidden rounded-btn bg-white ring-1 ring-line">
              <FotoProduto src={i.imagem} alt="" temFoto={i.temFoto} compacto sizes="56px" className="p-1.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[14px] leading-5 font-medium text-ink [overflow-wrap:anywhere]">{quebravel(i.nome)}</span>
              <span className="mt-0.5 block text-[13px] leading-[18px] text-muted tabular-nums">
                {i.quantidade} × {formatarPreco(i.preco)}
              </span>
            </span>
            <span className="shrink-0 text-[15px] leading-5 font-semibold text-ink tabular-nums">{formatarPreco(i.preco * i.quantidade)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between border-t border-line pt-3">
        <span className="text-muted">
          Total ({unidades} {unidades === 1 ? "unidade" : "unidades"})
        </span>
        <span className="text-[24px] leading-8 font-extrabold text-ink tabular-nums">{formatarPreco(total)}</span>
      </p>
      <p className="mt-1 text-right text-small text-muted">
        {parcelamento(total) ? `ou ${parcelamento(total)} sem juros no cartão` : "Pagamento à vista (parcela mínima de R$ 30)"}
      </p>
      <p className="mt-3 text-small text-muted">Pagamento na loja, na retirada. Preços e estoque são confirmados pela loja.</p>
    </>
  );
}

/** Depois de enviar: o carrinho já foi esvaziado e a página do pedido está abrindo. Fica aqui só um instante. */
function Enviado({ id, codigo }: { id: string; codigo: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  return (
    <div role="status" className="mx-auto max-w-xl rounded-card bg-white p-6 text-center ring-1 ring-line lg:p-10">
      <CircleCheck aria-hidden className="mx-auto size-14 text-[#00875a]" />
      <h2 ref={titulo} tabIndex={-1} className="mt-4 text-h2 text-ink outline-none">
        Pedido {codigo} enviado!
      </h2>
      <p className="mt-2 flex items-center justify-center gap-2 text-body text-muted">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        Abrindo a página do seu pedido…
      </p>
      <Link href={`/pedido/${id}?novo=1`} className="mt-5 inline-flex min-h-12 items-center justify-center rounded-btn bg-brand px-6 font-bold text-white hover:bg-[#263b73]">
        Abrir meu pedido
      </Link>
    </div>
  );
}

function Formulario({ itens, aoConcluir }: { itens: ItemCarrinho[]; aoConcluir: (pedido: { id: string; codigo: string }) => void }) {
  const id = useId();
  const router = useRouter();
  const cadastro = useCadastro();
  const { conta } = useConta();
  const minuto = useMinutoAtual();
  const dias = useDiasDeRetirada();
  const formRef = useRef<HTMLFormElement>(null);

  // Rascunho: o que a pessoa já digitou (menos a autorização) volta se a página recarregar ou se ela for entrar na conta e voltar.
  const [rascunho] = useState(() => lerRascunho(armazenamentoDaAba()));
  const [nome, setNome] = useState(() => rascunho?.nome || cadastro?.nome || "");
  const [whats, setWhats] = useState(() => formatarTelefoneDigitado(rascunho?.whatsapp || cadastro?.whatsapp || ""));
  const [email, setEmail] = useState(() => rascunho?.email || cadastro?.email || "");
  const [obs, setObs] = useState(() => rascunho?.observacao ?? "");
  const [aceite, setAceite] = useState(false);
  const [escolha, setEscolha] = useState<EscolhaDia>(() => rascunho?.escolha ?? { tipo: "proximo-dia-util", data: "" });
  const [tocados, setTocados] = useState<Partial<Record<CampoRetirada, boolean>>>({});
  const [erroDia, setErroDia] = useState("");
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);

  // O botão de enviar fica preso ao rodapé no celular: avisa o aviso de cookies e o botão flutuante do WhatsApp para subirem.
  useBarraFixa(true);

  useEffect(() => {
    guardarRascunho(armazenamentoDaAba(), { nome, whatsapp: whats, email, observacao: obs, escolha });
  }, [nome, whats, email, obs, escolha]);

  const retirada = dias ? retiradaDaEscolha(escolha, dias) : null;
  const resultado = validarRetirada({ nome, whatsapp: whats, email, aceite, diaOk: Boolean(retirada), comConta: Boolean(conta) });
  const total = totalDoCarrinho(itens);
  const unidades = unidadesNoCarrinho(itens);
  const previa = minuto ? avisoDoPedido(new Date(minuto * 60_000)) : null;
  const tocar = (campo: CampoRetirada) => setTocados((t) => (t[campo] ? t : { ...t, [campo]: true }));
  // O erro de um campo só aparece depois que a pessoa passou por ele.
  const erro = (campo: CampoRetirada) => (tocados[campo] ? resultado.erros[campo] : undefined);
  const erroDoDia = erroDia || (escolha.tipo === "escolhido" && !retirada ? MENSAGENS_RETIRADA.retirada : undefined);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    if (!resultado.valido || !retirada) {
      // Enter dentro de um campo com algo faltando: mostra os erros e leva o foco ao primeiro.
      setTocados({ nome: true, whatsapp: true, email: true, retirada: true, aceite: true });
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [name="' + NOME_CAMPO_DIA + '"]')?.focus());
      return;
    }

    setEnviando(true);
    setFalha("");
    try {
      const resposta = await fetch("/api/retirada", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente: { nome: conta ? conta.nome : nome.trim(), whatsapp: conta ? formatarWhatsapp(conta.whatsapp) : whats.trim(), email: email.trim() },
          itens: itens.map((i) => ({ codigo: i.codigo, nome: i.nome, quantidade: i.quantidade, preco: i.preco })),
          observacao: obs.trim() || undefined,
          retirada,
          aceite: true,
        }),
      });
      const corpo = (await resposta.json().catch(() => null)) as { ok?: boolean; id?: string; codigo?: string; erro?: string } | null;
      if (resposta.status === 422 && corpo?.erro === "data") {
        // O dia deixou de valer (passou da meia-noite, por exemplo): a lista é recalculada e a pessoa escolhe de novo.
        setEscolha({ tipo: "escolhido", data: "" });
        setErroDia("Esse dia não está disponível. Escolha outro.");
        formRef.current?.querySelector<HTMLElement>(`[name="${NOME_CAMPO_DIA}"]`)?.focus();
        return;
      }
      if (!resposta.ok || !corpo?.ok || !corpo.id || !corpo.codigo) {
        setFalha(MENSAGEM_ERRO[resposta.status] ?? FALHA_GERAL);
        return;
      }
      evento("pedido_retirada", { unidades, total: Math.round(total), aviso: previa?.tipo, codigo: corpo.codigo }, true);
      // Antes de esvaziar: avisarCarrinhoFinalizado lê os itens do carrinho.
      avisarCarrinhoFinalizado(cadastro, "retirada");
      registrarPedido({ id: corpo.id, codigo: corpo.codigo, criadoEm: new Date().toISOString() });
      apagarRascunho(armazenamentoDaAba());
      // A tela de "enviado" assume antes de o carrinho esvaziar, para não piscar "carrinho vazio".
      aoConcluir({ id: corpo.id, codigo: corpo.codigo });
      esvaziarCarrinho();
      router.push(`/pedido/${corpo.id}?novo=1`);
    } catch {
      // Rede caiu: a pessoa continua na página, com tudo preenchido.
      setFalha(FALHA_GERAL);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      {/* Celular: o resumo abre e fecha no topo. Computador: fica ao lado, parado. */}
      <details className="group min-w-0 rounded-card bg-white ring-1 ring-line lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 text-body text-ink">
            Resumo do pedido · {unidades} {unidades === 1 ? "item" : "itens"} · <strong className="tabular-nums">{formatarPreco(total)}</strong>
          </span>
          <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="border-t border-line px-4 pt-1 pb-4">
          <ListaDoResumo itens={itens} total={total} />
        </div>
      </details>

      <form ref={formRef} onSubmit={enviar} noValidate className="grid min-w-0 gap-4 lg:col-start-1 lg:row-start-1">
        <section aria-labelledby={`${id}-dados`} className={`${cartao} grid gap-3`}>
          <TituloDaParte>
            <span id={`${id}-dados`}>1. Seus dados</span>
          </TituloDaParte>

          {conta ? (
            <div className="rounded-btn bg-tint px-4 py-3">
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
              <Campo id={`${id}-nome`} rotulo="Seu nome" erro={erro("nome")}>
                <input
                  id={`${id}-nome`}
                  name="nome"
                  autoComplete="name"
                  enterKeyHint="next"
                  value={nome}
                  maxLength={120}
                  onChange={(e) => setNome(e.target.value)}
                  onBlur={() => tocar("nome")}
                  className={`${classeCampo} h-12`}
                  {...ariaCampo(`${id}-nome`, erro("nome"))}
                />
              </Campo>
              <Campo id={`${id}-whatsapp`} rotulo="WhatsApp com DDD" erro={erro("whatsapp")}>
                <input
                  id={`${id}-whatsapp`}
                  name="whatsapp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  enterKeyHint="next"
                  placeholder="(11) 99999-9999"
                  value={whats}
                  onChange={(e) => setWhats(formatarTelefoneDigitado(e.target.value))}
                  onBlur={() => tocar("whatsapp")}
                  className={`${classeCampo} h-12`}
                  {...ariaCampo(`${id}-whatsapp`, erro("whatsapp"))}
                />
              </Campo>
              <p className="text-small text-muted">
                Tem conta?{" "}
                <Link href="/conta/entrar?proximo=/carrinho/retirada" className="font-bold text-brand hover:underline">
                  Entrar
                </Link>{" "}
                para os pedidos ficarem guardados. O que você já digitou fica aqui.
              </p>
            </>
          )}
          <Campo id={`${id}-email`} rotulo="E-mail" opcional erro={erro("email")}>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              enterKeyHint="next"
              value={email}
              maxLength={160}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => tocar("email")}
              className={`${classeCampo} h-12`}
              {...ariaCampo(`${id}-email`, erro("email"))}
            />
          </Campo>
          <Campo id={`${id}-observacao`} rotulo="Observação" opcional>
            <textarea
              id={`${id}-observacao`}
              name="observacao"
              rows={2}
              maxLength={500}
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              className={`${classeCampo} resize-y py-3`}
            />
          </Campo>
        </section>

        <section aria-label="Dia da retirada" className={`${cartao} grid gap-3`}>
          <TituloDaParte>2. Dia da retirada</TituloDaParte>
          <EscolherDiaRetirada
            dias={dias}
            escolha={escolha}
            aoMudar={(nova) => {
              setErroDia("");
              setEscolha(nova);
            }}
            erro={erroDoDia}
          />
        </section>

        <section aria-label="Confirmar o pedido" className={`${cartao} grid gap-3`}>
          <TituloDaParte>3. Confirmar</TituloDaParte>
          <div>
            <label htmlFor={`${id}-aceite`} className="flex min-h-11 cursor-pointer items-start gap-3 text-small text-ink">
              <input
                id={`${id}-aceite`}
                name="aceite"
                type="checkbox"
                checked={aceite}
                onChange={(e) => {
                  setAceite(e.target.checked);
                  tocar("aceite");
                }}
                className="mt-0.5 size-5 shrink-0 accent-brand"
                {...ariaCampo(`${id}-aceite`, erro("aceite"))}
              />
              <span>Autorizo a Multsystems a falar comigo pelo WhatsApp sobre este pedido</span>
            </label>
            {erro("aceite") && (
              <p id={`${id}-aceite-erro`} role="alert" className="erro-campo mt-1.5 text-small text-red-700">
                {erro("aceite")}
              </p>
            )}
          </div>

          {previa && (
            <div className="flex items-start gap-3 rounded-btn bg-tint px-4 py-3">
              <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
              <div className="min-w-0">
                <p className="text-small font-bold text-ink">Se você enviar agora</p>
                <p className="mt-1 text-small text-ink">{previa.texto}</p>
              </div>
            </div>
          )}

          <p className="text-[13px] leading-[18px] text-muted">
            Veja como tratamos seus dados na{" "}
            <Link href="/privacidade" className="font-bold text-brand hover:underline">
              Política de Privacidade
            </Link>
            .
          </p>
        </section>

        {/* Celular: preso ao rodapé (com a área segura do iPhone). Computador: logo abaixo dos cartões. */}
        <div className="sticky bottom-0 z-30 -mx-4 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:rounded-card md:border-0 md:bg-transparent md:p-0">
          {falha && (
            <p role="alert" className="erro-campo mb-3 rounded-btn bg-red-50 px-4 py-3 text-small text-red-700">
              {falha}
            </p>
          )}
          {!resultado.valido && (
            <p id={`${id}-falta`} aria-live="polite" className="mb-2 text-small text-muted">
              Para enviar, falta: <strong className="font-semibold text-ink">{listaEmPalavras(resultado.faltando)}</strong>.
            </p>
          )}
          <button
            type="submit"
            disabled={!resultado.valido || enviando}
            aria-describedby={resultado.valido ? undefined : `${id}-falta`}
            className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-btn bg-brand px-4 text-body font-bold text-white transition-[background-color,transform] hover:bg-[#263b73] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#dfe5f3] disabled:text-[#5b6b94] disabled:hover:bg-[#dfe5f3] disabled:active:scale-100"
          >
            {enviando ? (
              <>
                <LoaderCircle aria-hidden className="size-5 animate-spin" />
                Enviando pedido…
              </>
            ) : (
              <>Enviar pedido de retirada · {formatarPreco(total)}</>
            )}
          </button>
          <p className="mt-2 text-center text-small text-muted">
            <Link href="/carrinho" className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
              Voltar ao carrinho
            </Link>
          </p>
        </div>
      </form>

      <aside aria-labelledby={`${id}-resumo`} className={`${cartao} hidden lg:sticky lg:top-[104px] lg:col-start-2 lg:row-start-1 lg:block`}>
        <h2 id={`${id}-resumo`} className="mb-1 text-h3 text-ink">
          Resumo do pedido
        </h2>
        <ListaDoResumo itens={itens} total={total} />
        <Link href="/carrinho" className="mt-3 inline-flex min-h-11 items-center text-small font-bold text-brand hover:underline">
          Alterar itens no carrinho
        </Link>
      </aside>
    </div>
  );
}

/**
 * Página do pedido de retirada (`/carrinho/retirada`): resumo do pedido, os dados, o dia e a autorização, com o botão de
 * enviar travado até tudo o que é obrigatório estar certo. O que a pessoa digita fica guardado até fechar a aba. Ao enviar,
 * ela vai para a página do pedido (`/pedido/[id]`), que já mostra o acompanhamento.
 */
export function PaginaRetirada() {
  const itens = useCarrinho();
  const hidratado = useHidratado();
  const [enviado, setEnviado] = useState<{ id: string; codigo: string } | null>(null);

  if (enviado) return <Enviado id={enviado.id} codigo={enviado.codigo} />;
  if (!hidratado) return <div aria-busy="true" aria-label="Carregando" className="h-72 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />;

  if (itens.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-card bg-white p-8 text-center ring-1 ring-line lg:p-12">
        <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-full bg-tint text-brand">
          <ShoppingCart className="size-7" />
        </span>
        <p className="mt-5 text-h3 text-ink">Seu carrinho está vazio</p>
        <p className="mt-2 text-body text-muted">Escolha os produtos antes de pedir a retirada.</p>
        <Link href="/produtos" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-btn bg-brand px-6 font-bold text-white hover:bg-[#263b73]">
          Ver produtos
        </Link>
      </div>
    );
  }

  return <Formulario itens={itens} aoConcluir={setEnviado} />;
}
