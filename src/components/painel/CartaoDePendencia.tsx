"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  aprovarTrocaDaConta,
  confirmarContaDaLoja,
  recusarTrocaDaConta,
  recusarVerificacaoDaConta,
  type ResultadoConta,
} from "@/lib/painel-contas-actions";
import { whatsappLink } from "@/lib/whatsapp";

export type PendenciaDoPainel = {
  contaId: string;
  tipo: "troca" | "verificacao";
  numero: string;
  nome: string;
  /** Só dígitos, com 55. */
  whatsapp: string;
  whatsappFormatado: string;
  /** "há 2 h", já pronto (a hora de agora vem do servidor). */
  quando: string;
};

const botao =
  "inline-flex min-h-11 w-full items-center justify-center rounded-btn px-4 text-[15px] leading-5 font-bold whitespace-nowrap transition-[background-color,border-color,color,transform] active:scale-[0.98] disabled:opacity-60";
const primario = `${botao} bg-brand text-white hover:bg-[#263b73]`;
const secundario = `${botao} border border-line bg-white text-ink hover:border-brand hover:text-brand`;

/**
 * Um pedido de troca de senha ou de verificação da conta: quem pediu, quando, e os botões "Aprovar" (ou "Confirmar
 * conta"), "Recusar" e "Abrir conversa" (a reserva manual: abre o WhatsApp do cliente).
 * Atenção da loja: só aprovar depois de conferir que a mensagem chegou do mesmo número da conta.
 */
export function CartaoDePendencia({ p }: { p: PendenciaDoPainel }) {
  const router = useRouter();
  const [pendente, comecar] = useTransition();
  const [erro, setErro] = useState("");
  const troca = p.tipo === "troca";

  function decidir(acao: (id: string, numero: string) => Promise<ResultadoConta>) {
    setErro("");
    comecar(async () => {
      const r = await acao(p.contaId, p.numero);
      if (!r.ok) setErro(r.erro);
      router.refresh();
    });
  }

  return (
    <li className="rounded-card bg-white p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-[18px] leading-6 font-extrabold text-ink [overflow-wrap:anywhere]">{p.nome}</p>
          <p className="text-body text-ink tabular-nums">{p.whatsappFormatado}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-body font-extrabold text-ink">{p.numero}</p>
          <p className="text-small text-muted">pedido {p.quando}</p>
        </div>
      </div>
      <p className="mt-3 text-small text-muted">
        {troca
          ? "Pediu para trocar a senha. Aprove só se a mensagem com este número chegou do mesmo WhatsApp da conta. A senha antiga vale até você aprovar."
          : "Quer a conta verificada para ver os pedidos antigos do número. Confirme só se a mensagem com este número chegou do mesmo WhatsApp da conta."}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <button type="button" disabled={pendente} onClick={() => decidir(troca ? aprovarTrocaDaConta : confirmarContaDaLoja)} className={primario}>
          {troca ? "Aprovar" : "Confirmar conta"}
        </button>
        <button type="button" disabled={pendente} onClick={() => decidir(troca ? recusarTrocaDaConta : recusarVerificacaoDaConta)} className={secundario}>
          Recusar
        </button>
        <a href={whatsappLink(p.whatsapp)} target="_blank" rel="noopener noreferrer" className={secundario}>
          Abrir conversa
        </a>
      </div>
      {erro && (
        <p role="alert" className="erro-campo mt-3 rounded-btn bg-red-50 px-4 py-3 text-small text-red-700">
          {erro}
        </p>
      )}
    </li>
  );
}
