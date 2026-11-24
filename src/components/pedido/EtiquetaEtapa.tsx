import { ETAPAS, type StatusPedido } from "@/lib/retirada";

/**
 * Pílula do estado do pedido: ícone + nome curto, nas cores da tabela ETAPAS. É a única forma de mostrar o estado:
 * cartão do painel, página do pedido, tela de sucesso e histórico.
 */
export function EtiquetaEtapa({ status, className = "" }: { status: StatusPedido; className?: string }) {
  const etapa = ETAPAS[status];
  const Icone = etapa.icone;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] leading-5 font-bold tracking-normal whitespace-nowrap normal-case ${etapa.cor.pilula} ${className}`}>
      <Icone aria-hidden className="size-3.5 shrink-0" />
      {etapa.curto}
    </span>
  );
}
