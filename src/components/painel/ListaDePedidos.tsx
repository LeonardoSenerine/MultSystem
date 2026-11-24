"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { WhatsAppIcon } from "@/components/icones-marca";
import { CartaoPedido, type ResultadoDoEnvio } from "@/components/painel/CartaoPedido";
import type { DiaDeRetirada, Pedido } from "@/lib/retirada";

/** Um pedido do painel com o que depende de "agora" e do servidor, já calculado na página. */
export type PedidoDoPainel = {
  pedido: Pedido;
  /** Data de retirada em rótulo curto ("ter, 24/11") e a situação dela (hoje, amanhã, atrasado, futuro). */
  retirada: { rotulo: string; situacao: "hoje" | "amanha" | "atrasado" | "futuro" } | null;
  /** Link do WhatsApp pessoal com a mensagem do estado atual, quando o BotConversa não enviou. */
  linkReserva: string | null;
  /** O "agora" do servidor (ISO), para o histórico dizer "Hoje" e "Ontem" igual no servidor e no navegador. */
  agora: string;
};

const ULTIMOS_AVISOS = 5;

/**
 * A lista de cartões. Fica montada mesmo quando a lista esvazia (o pedido muda de aba assim que o estado muda), para
 * guardar o resultado do último envio: a faixa verde (BotConversa enviou) ou a amarela com o botão do WhatsApp.
 * O botão continua no cartão do pedido, na aba do novo estado, enquanto ele estiver naquele estado.
 */
export function ListaDePedidos({ pedidos, dias, vazio }: { pedidos: PedidoDoPainel[]; dias: DiaDeRetirada[]; vazio: string }) {
  const [avisos, setAvisos] = useState<(ResultadoDoEnvio & { chave: number })[]>([]);

  const registrar = (r: ResultadoDoEnvio) =>
    setAvisos((atuais) => [{ ...r, chave: Date.now() }, ...atuais.filter((a) => a.codigo !== r.codigo)].slice(0, ULTIMOS_AVISOS));

  return (
    <>
      {avisos.length > 0 && (
        <ul aria-label="Resultado dos envios ao cliente" className="mb-4 grid gap-2">
          {avisos.map((a) => (
            <li
              key={a.chave}
              role="status"
              className={`erro-campo flex flex-wrap items-center gap-x-3 gap-y-1 rounded-btn px-4 py-2 text-small ${a.whatsapp ? "bg-[#fff8e1] text-ink" : "bg-[#e6f6ef] text-[#00734c]"}`}
            >
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="font-bold">{a.codigo}:</span>{" "}
                {a.whatsapp ? "o BotConversa não enviou. Envie pelo seu WhatsApp:" : "mensagem enviada ao cliente pelo BotConversa."}
              </span>
              {a.whatsapp && (
                <a
                  href={a.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-btn bg-whatsapp px-4 text-[15px] leading-5 font-bold text-ink hover:bg-[#1fbe5a]"
                >
                  <WhatsAppIcon className="size-4" />
                  Enviar pelo WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setAvisos((atuais) => atuais.filter((x) => x.chave !== a.chave))}
                aria-label={`Fechar o aviso do pedido ${a.codigo}`}
                className="grid size-11 place-items-center rounded-btn text-muted hover:text-ink"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {pedidos.length === 0 ? (
        <p className="rounded-card bg-white p-8 text-center text-body text-muted ring-1 ring-line">{vazio}</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {pedidos.map((p) => (
            <CartaoPedido key={`${p.pedido.id}-${p.pedido.status}`} {...p} dias={dias} aoEnviar={registrar} />
          ))}
        </ul>
      )}
    </>
  );
}
