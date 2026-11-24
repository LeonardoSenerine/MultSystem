"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { EscolherDiaRetirada, NOME_CAMPO_DIA, escolhaDoPedido, retiradaDaEscolha, type EscolhaDia } from "@/components/carrinho/EscolherDiaRetirada";
import { WhatsAppIcon } from "@/components/icones-marca";
import { TituloDaParte } from "@/components/forms/TituloDaParte";
import { Campo, ariaCampo, classeCampo, mascararTelefone } from "@/components/forms/campos";
import { EditorDeItens, NOME_CAMPO_ITENS, itensQueFicam, quantidadesIniciais, type Quantidades } from "@/components/pedido/EditorDeItens";
import type { PedidoDoPainel } from "@/components/painel/ListaDePedidos";
import { EtiquetaEtapa } from "@/components/pedido/EtiquetaEtapa";
import { LinhaDoTempo } from "@/components/pedido/LinhaDoTempo";
import { formatarPreco } from "@/lib/formato";
import { editarPedido, mudarStatus } from "@/lib/painel-actions";
import { ETAPAS, telefoneComPais, type DiaDeRetirada, type Pedido, type StatusPedido, type TipoAviso } from "@/lib/retirada";

const ROTULO_AVISO: Record<TipoAviso, string> = {
  horario: "Feito no horário de atendimento",
  "fora-do-horario": "Feito fora do horário de atendimento",
  "fim-de-semana": "Feito no fim de semana",
};

const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const soDia = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
const soHora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "23/11 às 10:32" */
const diaEHora = (iso: string) => `${soDia.format(new Date(iso))} às ${soHora.format(new Date(iso))}`;

const botao =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-btn px-4 text-[15px] leading-5 font-bold transition-[background-color,border-color,color,transform] active:scale-[0.98] disabled:opacity-60";

/** O resultado de um envio ao cliente, para a lista mostrar a faixa verde ou a amarela. */
export type ResultadoDoEnvio = { codigo: string; status: StatusPedido; whatsapp: string | null };

const ETIQUETA_RETIRADA = {
  hoje: { texto: "hoje", cor: "bg-brand text-white" },
  amanha: { texto: "amanhã", cor: "bg-[#e3ebff] text-brand" },
  atrasado: { texto: "atrasado", cor: "bg-[#fdecec] text-[#b42318]" },
} as const;

/**
 * Um pedido no painel, com os botões do próximo passo. Cada botão chama a Server Action, que muda o estado no
 * backend e avisa o cliente pelo BotConversa. Se o BotConversa não enviar, o cartão mostra o botão "Enviar pelo
 * WhatsApp" (um link direto, que nenhum navegador bloqueia). "Retirado" não tem mensagem.
 */
export function CartaoPedido({
  pedido,
  retirada,
  linkReserva,
  dias,
  aoEnviar,
}: PedidoDoPainel & { dias: DiaDeRetirada[]; aoEnviar: (r: ResultadoDoEnvio) => void }) {
  const id = useId();
  const [fazendo, setFazendo] = useState<StatusPedido | null>(null);
  const [erro, setErro] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [editando, setEditando] = useState(false);

  async function agir(status: StatusPedido, motivoCancelar?: string) {
    setErro("");
    setFazendo(status);
    try {
      const r = await mudarStatus(pedido.id, status, motivoCancelar);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      if (status !== "retirado") aoEnviar({ codigo: pedido.codigo, status, whatsapp: r.whatsapp });
      setCancelando(false);
    } catch {
      setErro("Não foi possível concluir. Verifique a internet e tente de novo.");
    } finally {
      setFazendo(null);
    }
  }

  const ocupado = fazendo !== null;
  const unidades = pedido.itens.reduce((s, i) => s + i.quantidade, 0);
  const editavel = pedido.status === "aguardando" || pedido.status === "confirmado";
  // O próximo passo (botão principal, na cor da etapa de destino).
  const proximo = ({ aguardando: "confirmado", confirmado: "pronto", pronto: "retirado" } as Partial<Record<StatusPedido, StatusPedido>>)[pedido.status];
  const ProximoIcone = ETAPAS[proximo ?? "confirmado"].icone;

  // Como a mensagem do estado atual saiu (vem do histórico): a faixa continua na tela mesmo depois de recarregar.
  const entradaDoEstado = [...pedido.historico].reverse().find((h) => h.status === pedido.status && !h.evento);
  const faixaVerde = entradaDoEstado?.aviso === "botconversa";
  const faixaAmarela = entradaDoEstado?.aviso === "whatsapp-manual" && linkReserva;

  return (
    <li className="min-w-0 rounded-card bg-white p-5 ring-1 ring-line lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-[22px] leading-7 font-extrabold tracking-tight text-ink tabular-nums">{pedido.codigo}</p>
          <p className="text-small text-muted">{quando.format(new Date(pedido.criadoEm))}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {pedido.editadoPeloClienteEm && (
            <span className="rounded-full bg-[#ffe3c2] px-3 py-1 text-[13px] leading-5 font-bold text-[#8a3b00]">Editado pelo cliente</span>
          )}
          <EtiquetaEtapa status={pedido.status} />
        </div>
      </div>

      {/* A mesma linha do tempo que o cliente vê. */}
      <div className="mt-4">
        <LinhaDoTempo pedido={pedido} />
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink">
        {retirada && pedido.retirada ? (
          <>
            <span className="font-bold">Retirada: {retirada.rotulo}</span>
            {retirada.situacao !== "futuro" && (
              <span className={`rounded-full px-2.5 py-0.5 text-[12px] leading-5 font-bold ${ETIQUETA_RETIRADA[retirada.situacao].cor}`}>
                {ETIQUETA_RETIRADA[retirada.situacao].texto}
              </span>
            )}
            <span className="text-small text-muted">{pedido.retirada.tipo === "proximo-dia-util" ? "próximo dia útil" : "escolhido pelo cliente"}</span>
          </>
        ) : (
          <span className="text-small text-muted">Dia não informado</span>
        )}
      </p>

      {editando ? (
        <FormularioDeEdicao pedido={pedido} dias={dias} aoFechar={() => setEditando(false)} />
      ) : (
        <>
          <dl className="mt-4 grid gap-1 text-body">
            <div className="flex flex-wrap gap-x-2">
              <dt className="sr-only">Cliente</dt>
              <dd className="font-bold text-ink [overflow-wrap:anywhere]">{pedido.cliente.nome}</dd>
            </div>
            <div className="flex flex-wrap items-center gap-x-3">
              <dt className="sr-only">WhatsApp</dt>
              <dd>
                <a
                  href={`https://wa.me/${telefoneComPais(pedido.cliente.whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand tabular-nums hover:underline"
                >
                  <WhatsAppIcon className="size-4" />
                  {pedido.cliente.whatsapp}
                </a>
              </dd>
              {pedido.cliente.email && (
                <>
                  <dt className="sr-only">E-mail</dt>
                  <dd className="text-small text-muted [overflow-wrap:anywhere]">{pedido.cliente.email}</dd>
                </>
              )}
            </div>
          </dl>

          <ul className="mt-3 divide-y divide-line rounded-btn border border-line text-small">
            {pedido.itens.map((i) => (
              <li key={i.codigo} className="flex items-start justify-between gap-3 px-3 py-2">
                <span className="min-w-0 text-ink [overflow-wrap:anywhere]">
                  <span className="font-bold tabular-nums">{i.quantidade}x</span> {i.nome}
                  <span className="block text-[12px] leading-4 text-muted">cód. {i.codigo}</span>
                </span>
                <span className="shrink-0 text-muted tabular-nums">{formatarPreco(i.preco * i.quantidade)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-baseline justify-between text-body">
            <span className="text-muted">
              {unidades} {unidades === 1 ? "unidade" : "unidades"}
            </span>
            <span className="text-[18px] font-extrabold text-ink tabular-nums">{formatarPreco(pedido.total)}</span>
          </p>

          {pedido.observacao && (
            <p className="mt-3 rounded-btn bg-tint px-3 py-2 text-small text-ink [overflow-wrap:anywhere]">
              <span className="font-bold">Observação do cliente:</span> {pedido.observacao}
            </p>
          )}
        </>
      )}

      <p className="mt-3 text-[13px] leading-[18px] text-muted">
        {ROTULO_AVISO[pedido.aviso]}.
        {pedido.status === "aguardando" && " Os preços vêm do carrinho do cliente: confira preço e estoque antes de confirmar."}
      </p>
      {pedido.status === "cancelado" && pedido.motivoCancelamento && (
        <p className="mt-2 text-small text-ink [overflow-wrap:anywhere]">
          <span className="font-bold">Motivo:</span> {pedido.motivoCancelamento}
        </p>
      )}

      {faixaVerde && pedido.status !== "retirado" && (
        <p className="mt-3 rounded-btn bg-[#e6f6ef] px-3 py-2 text-small font-semibold text-[#00734c]">Mensagem enviada ao cliente pelo BotConversa.</p>
      )}
      {faixaAmarela && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-btn bg-[#fff8e1] px-3 py-2 text-small text-ink">
          <span className="min-w-0 flex-1 basis-48">O BotConversa não enviou. Envie pelo seu WhatsApp:</span>
          <a
            href={linkReserva}
            target="_blank"
            rel="noopener noreferrer"
            className={`${botao} bg-whatsapp text-ink hover:bg-[#1fbe5a]`}
          >
            <WhatsAppIcon className="size-4" />
            Enviar pelo WhatsApp
          </a>
        </div>
      )}

      {erro && (
        <p role="alert" className="erro-campo mt-3 rounded-btn bg-red-50 px-3 py-2 text-small text-red-700">
          {erro}
        </p>
      )}

      {(pedido.status === "aguardando" || pedido.status === "confirmado" || pedido.status === "pronto") && !editando && (
        <div className="mt-4 border-t border-line pt-4">
          {cancelando ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void agir("cancelado", motivo);
              }}
              className="grid gap-3"
            >
              <div>
                <label htmlFor={`${id}-motivo`} className="mb-1.5 flex items-baseline justify-between text-small font-semibold text-ink">
                  <span>Motivo do cancelamento</span>
                  <span className="text-[12px] leading-4 font-medium text-muted">opcional</span>
                </label>
                <input
                  id={`${id}-motivo`}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  maxLength={300}
                  autoFocus
                  placeholder="Ex.: produto sem estoque"
                  className={`${classeCampo} h-12`}
                />
                <p className="mt-1.5 text-[13px] leading-[18px] text-muted">O motivo vai na mensagem de WhatsApp para o cliente.</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="submit" disabled={ocupado} className={`${botao} ${ETAPAS.cancelado.cor.botao}`}>
                  <ETAPAS.cancelado.icone aria-hidden className="size-4" />
                  {fazendo === "cancelado" ? "Cancelando…" : ETAPAS.cancelado.acao}
                </button>
                <button type="button" disabled={ocupado} onClick={() => setCancelando(false)} className={`${botao} border border-line text-ink hover:border-brand hover:text-brand`}>
                  Voltar
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {proximo && (
                <button type="button" disabled={ocupado} onClick={() => agir(proximo)} className={`${botao} ${ETAPAS[proximo].cor.botao}`}>
                  <ProximoIcone aria-hidden className="size-4" />
                  {fazendo === proximo ? "Salvando…" : ETAPAS[proximo].acao}
                </button>
              )}
              {editavel && (
                <button type="button" disabled={ocupado} onClick={() => setEditando(true)} className={`${botao} border border-line text-ink hover:border-brand hover:text-brand`}>
                  <Pencil aria-hidden className="size-4" />
                  Editar
                </button>
              )}
              <button type="button" disabled={ocupado} onClick={() => setCancelando(true)} className={`${botao} ${ETAPAS.cancelado.cor.botao}`}>
                <ETAPAS.cancelado.icone aria-hidden className="size-4" />
                {ETAPAS.cancelado.acao}
              </button>            </div>
          )}
        </div>
      )}

      <details className="mt-3 text-[13px] leading-[18px] text-muted">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-ink">Histórico do pedido</summary>
        <ol className="grid gap-1.5 pb-1">
          {pedido.historico.map((h, n) => (
            <li key={n} className="[overflow-wrap:anywhere]">
              {h.evento === "editado" ? (
                <>
                  Editado {h.por === "loja" ? "pela loja" : "pelo cliente"} {diaEHora(h.em)}: {h.resumo}
                </>
              ) : (
                <>
                  <EtiquetaEtapa status={h.status} className="mr-1.5 align-middle" /> {diaEHora(h.em)}
                  {h.aviso === "botconversa" && " · mensagem pelo BotConversa"}
                  {h.aviso === "whatsapp-manual" && " · enviar pelo WhatsApp"}
                </>
              )}
            </li>
          ))}
        </ol>
      </details>

      <p className="mt-1 text-[13px] leading-[18px]">
        <Link href={`/pedido/${pedido.id}`} target="_blank" prefetch={false} className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
          Ver a página que o cliente vê
        </Link>
      </p>
    </li>
  );
}

type CamposEdicao = "nome" | "whatsapp" | "itens" | "retirada";

/** Edição do pedido pela loja, dentro do cartão: tudo o que o cliente pode mudar, mais o nome e o WhatsApp (sem pedir os 4 dígitos). */
function FormularioDeEdicao({ pedido, dias, aoFechar }: { pedido: Pedido; dias: DiaDeRetirada[]; aoFechar: () => void }) {
  const id = useId();
  const [quantidades, setQuantidades] = useState<Quantidades>(() => quantidadesIniciais(pedido.itens));
  // null = a loja não mexeu no dia: o pedido fica como está.
  const [escolha, setEscolha] = useState<EscolhaDia | null>(null);
  const [erros, setErros] = useState<Partial<Record<CamposEdicao, string>>>({});
  const [falha, setFalha] = useState("");
  const [salvando, setSalvando] = useState(false);
  const diaAtual = pedido.retirada?.data;

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (salvando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Partial<Record<CamposEdicao, string>> = {};
    if (d.nome.trim().length < 2) novos.nome = "Informe o nome do cliente.";
    if (d.whatsapp.replace(/\D/g, "").length < 10) novos.whatsapp = "Informe o WhatsApp com DDD.";
    const itens = itensQueFicam(quantidades);
    if (itens.length === 0) novos.itens = "O pedido precisa ficar com pelo menos 1 item.";
    const retirada = escolha ? retiradaDaEscolha(escolha, dias, diaAtual) : undefined;
    if (escolha && !retirada) novos.retirada = "Escolha o dia da retirada.";
    setErros(novos);
    setFalha("");
    const primeiro = (Object.keys(novos) as CamposEdicao[])[0];
    if (primeiro) {
      const nome = primeiro === "retirada" ? NOME_CAMPO_DIA : primeiro === "itens" ? NOME_CAMPO_ITENS : primeiro;
      return form.querySelector<HTMLElement>(`[name="${nome}"]`)?.focus();
    }

    setSalvando(true);
    try {
      const r = await editarPedido(pedido.id, {
        itens,
        ...(retirada ? { retirada } : {}),
        observacao: (d.observacao ?? "").trim(),
        cliente: { nome: d.nome.trim(), whatsapp: d.whatsapp.trim() },
      });
      if (!r.ok) setFalha(r.erro);
      else aoFechar();
    } catch {
      setFalha("Não foi possível salvar. Verifique a internet e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="erro-campo mt-4 grid gap-4 rounded-card bg-tint p-4">
      <p className="text-small font-bold text-ink">Editar pedido {pedido.codigo}</p>
      <TituloDaParte>1. Dados do cliente</TituloDaParte>
      <Campo id={`${id}-nome`} rotulo="Nome do cliente" erro={erros.nome}>
        <input id={`${id}-nome`} name="nome" defaultValue={pedido.cliente.nome} autoComplete="off" className={`${classeCampo} h-12`} {...ariaCampo(`${id}-nome`, erros.nome)} />
      </Campo>
      <Campo id={`${id}-whatsapp`} rotulo="WhatsApp com DDD" erro={erros.whatsapp}>
        <input
          id={`${id}-whatsapp`}
          name="whatsapp"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          defaultValue={pedido.cliente.whatsapp}
          onInput={(e) => mascararTelefone(e.currentTarget)}
          className={`${classeCampo} h-12`}
          {...ariaCampo(`${id}-whatsapp`, erros.whatsapp)}
        />
      </Campo>

      <TituloDaParte>2. Itens do pedido</TituloDaParte>
      <EditorDeItens itens={pedido.itens} quantidades={quantidades} aoMudar={setQuantidades} erro={erros.itens} idErro={`${id}-itens-erro`} />

      <TituloDaParte>3. Dia da retirada</TituloDaParte>
      <EscolherDiaRetirada
        dias={dias}
        escolha={escolha ?? escolhaDoPedido(pedido.retirada, dias)}
        aoMudar={setEscolha}
        erro={erros.retirada}
        diaAtual={diaAtual}
      />

      <Campo id={`${id}-observacao`} rotulo="Observação" opcional>
        <textarea id={`${id}-observacao`} name="observacao" rows={2} maxLength={500} defaultValue={pedido.observacao ?? ""} className={`${classeCampo} resize-y py-3`} />
      </Campo>

      {falha && (
        <p role="alert" className="erro-campo rounded-btn bg-red-50 px-3 py-2 text-small text-red-700">
          {falha}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={salvando} className={`${botao} min-h-12 flex-1 bg-brand text-white hover:bg-[#263b73] sm:flex-none`}>
          {salvando ? "Salvando…" : "Salvar alterações"}
        </button>
        <button type="button" disabled={salvando} onClick={aoFechar} className={`${botao} min-h-12 border border-line bg-white text-ink hover:border-brand hover:text-brand`}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
