import { Check } from "lucide-react";
import { ETAPAS, ORDEM_ETAPAS, etapaAlcancada, type Pedido } from "@/lib/retirada";

/**
 * Linha do tempo do pedido (Recebido, Confirmado, Pronto, Retirado), a mesma na página do cliente e no cartão do
 * painel. Grade de 4 colunas iguais: em cada uma, a bolinha com o ícone centralizada e o rótulo embaixo. A ligação
 * não é uma linha única atrás de tudo: são 3 segmentos separados, cada um da borda direita de uma bolinha até a borda
 * esquerda da próxima, com respiro de 6 px de cada lado (nunca toca nem passa por baixo do círculo).
 *
 * Estados: concluída = bolinha azul com check branco; atual = bolinha na cor da etapa com anel suave e rótulo em
 * negrito na cor dela; futura = bolinha branca com borda cinza. Segmento concluído em azul, pendente em cinza claro.
 * Pedido cancelado: mostra até onde chegou (as alcançadas ficam concluídas, sem etapa atual); a etiqueta vermelha
 * "Cancelado" fica no cabeçalho de quem usa o componente.
 *
 * O raio da bolinha vem da variável --r (18 px em telas de 360, 20 px no celular, 22 px a partir de 768 px).
 */
export function LinhaDoTempo({ pedido }: { pedido: Pick<Pedido, "status" | "historico"> }) {
  const alcancada = etapaAlcancada(pedido);
  const cancelado = pedido.status === "cancelado";
  const estado = (n: number) => (cancelado ? (n <= alcancada ? "concluida" : "pendente") : n < alcancada ? "concluida" : n === alcancada ? "atual" : "pendente");

  return (
    <ol aria-label="Andamento do pedido" className="grid grid-cols-4 [--r:18px] min-[380px]:[--r:20px] md:[--r:22px]">
      {ORDEM_ETAPAS.map((status, n) => {
        const etapa = ETAPAS[status];
        const Icone = etapa.icone;
        const e = estado(n);
        const proxima = n + 1 <= alcancada; // o segmento até a próxima etapa já foi percorrido
        return (
          <li key={status} aria-current={e === "atual" ? "step" : undefined} className="relative flex min-w-0 flex-col items-center gap-2 text-center">
            {n < ORDEM_ETAPAS.length - 1 && (
              <span
                aria-hidden
                className={`absolute top-[calc(var(--r)_-_1px)] right-[calc(-50%_+_var(--r)_+_6px)] left-[calc(50%_+_var(--r)_+_6px)] h-0.5 rounded-full ${proxima ? "bg-brand" : "bg-line"}`}
              />
            )}
            <span
              aria-hidden
              className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full min-[380px]:size-10 md:size-11 ${
                e === "atual" ? etapa.cor.atual : e === "concluida" ? "bg-brand text-white" : "border-[1.5px] border-[#cfd8ec] bg-white text-muted"
              }`}
            >
              {e === "concluida" ? <Check className="size-[18px] md:size-5" strokeWidth={3} /> : <Icone className="size-[18px] md:size-5" />}
            </span>
            <span
              className={`text-[13px] leading-4 whitespace-nowrap ${e === "atual" ? `font-extrabold ${etapa.cor.icone}` : e === "concluida" ? "font-semibold text-ink" : "text-muted"}`}
            >
              {etapa.curto}
              <span className="sr-only">{e === "atual" ? " (etapa atual)" : e === "concluida" ? " (concluída)" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
