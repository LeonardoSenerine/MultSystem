"use client";

import { Check, PackageCheck, PackageOpen, X } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { WhatsAppIcon } from "@/components/icones-marca";
import { classeCampo } from "@/components/forms/campos";
import { formatarPreco } from "@/lib/formato";
import { mudarStatus } from "@/lib/painel-actions";
import { ROTULO_STATUS, telefoneComPais, type Pedido, type StatusPedido, type TipoAviso } from "@/lib/retirada";

const ROTULO_AVISO: Record<TipoAviso, string> = {
  horario: "Feito no horário de atendimento",
  "fora-do-horario": "Feito fora do horário de atendimento",
  "fim-de-semana": "Feito no fim de semana",
};

const COR_STATUS: Record<StatusPedido, string> = {
  aguardando: "bg-[#fff3cd] text-[#7a5200]",
  confirmado: "bg-[#e3ebff] text-brand",
  pronto: "bg-[#e6f6ef] text-[#00734c]",
  retirado: "bg-tint text-muted",
  cancelado: "bg-[#fdecec] text-[#b42318]",
};

const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

const botao =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-btn px-4 text-[15px] leading-5 font-bold transition-[background-color,border-color,color,transform] active:scale-[0.98] disabled:opacity-60";

/**
 * Um pedido no painel, com os botões do próximo passo. Cada botão chama a Server Action, que muda o estado no
 * backend, e depois abre o WhatsApp do cliente com a mensagem pronta numa nova aba ("Retirado" não abre nada).
 */
export function CartaoPedido({ pedido }: { pedido: Pedido }) {
  const id = useId();
  const [fazendo, setFazendo] = useState<StatusPedido | null>(null);
  const [erro, setErro] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");

  async function agir(status: StatusPedido, motivoCancelar?: string) {
    setErro("");
    setFazendo(status);
    // A aba do WhatsApp é aberta já no clique (senão o navegador bloqueia) e recebe o endereço quando a ação termina.
    const aba = status === "retirado" ? null : window.open("about:blank", "_blank");
    try {
      if (aba) aba.opener = null;
    } catch {
      // Sem acesso à aba: segue assim mesmo.
    }
    try {
      const r = await mudarStatus(pedido.id, status, motivoCancelar);
      if (!r.ok) {
        aba?.close();
        setErro(r.erro);
        return;
      }
      if (r.whatsapp) {
        if (aba) aba.location.href = r.whatsapp;
        else window.open(r.whatsapp, "_blank", "noopener,noreferrer");
      }
      setCancelando(false);
    } catch {
      aba?.close();
      setErro("Não foi possível concluir. Verifique a internet e tente de novo.");
    } finally {
      setFazendo(null);
    }
  }

  const ocupado = fazendo !== null;
  const unidades = pedido.itens.reduce((s, i) => s + i.quantidade, 0);

  return (
    <li className="rounded-card bg-white p-5 ring-1 ring-line lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-[22px] leading-7 font-extrabold tracking-tight text-ink tabular-nums">{pedido.codigo}</p>
          <p className="text-small text-muted">{quando.format(new Date(pedido.criadoEm))}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[13px] leading-5 font-bold ${COR_STATUS[pedido.status]}`}>{ROTULO_STATUS[pedido.status]}</span>
      </div>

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
      <p className="mt-3 text-[13px] leading-[18px] text-muted">
        {ROTULO_AVISO[pedido.aviso]}.
        {pedido.status === "aguardando" && " Os preços vêm do carrinho do cliente: confira preço e estoque antes de confirmar."}
      </p>
      {pedido.status === "cancelado" && pedido.motivoCancelamento && (
        <p className="mt-2 text-small text-ink [overflow-wrap:anywhere]">
          <span className="font-bold">Motivo:</span> {pedido.motivoCancelamento}
        </p>
      )}

      {erro && (
        <p role="alert" className="erro-campo mt-3 rounded-btn bg-red-50 px-3 py-2 text-small text-red-700">
          {erro}
        </p>
      )}

      {(pedido.status === "aguardando" || pedido.status === "confirmado" || pedido.status === "pronto") && (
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
                <button type="submit" disabled={ocupado} className={`${botao} bg-[#b42318] text-white hover:bg-[#912018]`}>
                  <WhatsAppIcon className="size-4" />
                  {fazendo === "cancelado" ? "Cancelando…" : "Cancelar pedido e avisar"}
                </button>
                <button type="button" disabled={ocupado} onClick={() => setCancelando(false)} className={`${botao} border border-line text-ink hover:border-brand hover:text-brand`}>
                  Voltar
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {pedido.status === "aguardando" && (
                <button type="button" disabled={ocupado} onClick={() => agir("confirmado")} className={`${botao} bg-brand text-white hover:bg-[#263b73]`}>
                  <Check aria-hidden className="size-4" />
                  {fazendo === "confirmado" ? "Confirmando…" : "Confirmar"}
                </button>
              )}
              {pedido.status === "confirmado" && (
                <button type="button" disabled={ocupado} onClick={() => agir("pronto")} className={`${botao} bg-whatsapp text-ink hover:bg-[#1fbe5a]`}>
                  <PackageCheck aria-hidden className="size-4" />
                  {fazendo === "pronto" ? "Salvando…" : "Pronto para retirada"}
                </button>
              )}
              {pedido.status === "pronto" && (
                <button type="button" disabled={ocupado} onClick={() => agir("retirado")} className={`${botao} bg-brand text-white hover:bg-[#263b73]`}>
                  <PackageOpen aria-hidden className="size-4" />
                  {fazendo === "retirado" ? "Salvando…" : "Retirado"}
                </button>
              )}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => setCancelando(true)}
                className={`${botao} border border-line text-ink hover:border-red-700 hover:text-red-700`}
              >
                <X aria-hidden className="size-4" />
                Cancelar
              </button>
            </div>
          )}
        </div>
      )}

      <p className="mt-4 text-[13px] leading-[18px]">
        <Link href={`/pedido/${pedido.id}`} target="_blank" prefetch={false} className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
          Ver a página que o cliente vê
        </Link>
      </p>
    </li>
  );
}
