import type { Metadata } from "next";
import { Check, MapPin, X } from "lucide-react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/Button";
import { WhatsAppIcon } from "@/components/icones-marca";
import { Migalhas } from "@/components/Migalhas";
import { getContato } from "@/lib/dados";
import { formatarPreco } from "@/lib/formato";
import { ErroPedidosApi, buscarPedido, retiradaConfigurada } from "@/lib/pedidos-api";
import { ROTULO_STATUS, avisoDoPedido, type Pedido, type StatusPedido } from "@/lib/retirada";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Acompanhar pedido",
  robots: { index: false, follow: false },
};

// O endereço do pedido é secreto e sem lista de ids conhecidos: não há como pré-renderizar a página, e o
// cabeçalho do site (que lê o endereço) espera o pedido do usuário. É uma página dinâmica de propósito.
export const instant = false;

/** Os quatro passos do pedido, na ordem. O cancelado sai da linha e aparece como aviso. */
const ETAPAS: { status: StatusPedido; rotulo: string }[] = [
  { status: "aguardando", rotulo: "Pedido recebido" },
  { status: "confirmado", rotulo: ROTULO_STATUS.confirmado },
  { status: "pronto", rotulo: ROTULO_STATUS.pronto },
  { status: "retirado", rotulo: ROTULO_STATUS.retirado },
];

const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

const FRASE_DO_ESTADO: Record<StatusPedido, string> = {
  aguardando: "Estamos conferindo o estoque. Avisamos pelo WhatsApp assim que o pedido for confirmado.",
  confirmado: "Seu pedido foi confirmado e já estamos separando. Avisamos pelo WhatsApp quando estiver pronto para retirar.",
  pronto: "Seu pedido está pronto. Pode vir retirar na loja, no horário de funcionamento. O pagamento é feito na retirada.",
  retirado: "Pedido retirado. Obrigado pela compra!",
  cancelado: "Não foi possível atender este pedido.",
};

function Linha({ pedido }: { pedido: Pedido }) {
  const indice = ETAPAS.findIndex((e) => e.status === pedido.status);
  return (
    <ol aria-label="Andamento do pedido" className="grid gap-0">
      {ETAPAS.map((etapa, n) => {
        const feito = indice >= 0 && n < indice;
        const atual = n === indice;
        const registro = pedido.historico.find((h) => h.status === etapa.status);
        return (
          <li key={etapa.status} aria-current={atual ? "step" : undefined} className="relative flex gap-4 pb-6 last:pb-0">
            {n < ETAPAS.length - 1 && <span aria-hidden className={`absolute top-8 left-4 -ml-px h-[calc(100%-2rem)] w-0.5 ${feito ? "bg-brand" : "bg-line"}`} />}
            <span
              aria-hidden
              className={`relative grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
                atual ? "bg-brand text-white ring-4 ring-brand/20" : feito ? "bg-brand text-white" : "bg-tint text-muted ring-1 ring-line"
              }`}
            >
              {feito ? <Check className="size-4" strokeWidth={3} /> : n + 1}
            </span>
            <div className="min-w-0 pt-1">
              <p className={`text-body ${atual ? "font-extrabold text-ink" : feito ? "font-semibold text-ink" : "text-muted"}`}>
                {etapa.rotulo}
                {atual && <span className="sr-only"> (etapa atual)</span>}
              </p>
              {registro && (feito || atual) && <p className="text-small text-muted">{quando.format(new Date(registro.em))}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

async function Conteudo({ params }: Pick<PageProps<"/pedido/[id]">, "params">) {
  await connection();
  const { id } = await params;
  const contato = getContato();

  if (!retiradaConfigurada()) {
    return <p className="rounded-card bg-white p-6 text-body text-muted ring-1 ring-line">O acompanhamento está indisponível no momento. Fale com a loja pelo WhatsApp.</p>;
  }

  let pedido: Pedido | null;
  try {
    pedido = await buscarPedido(id);
  } catch (erro) {
    console.error("[pedido] falha ao buscar o pedido", erro instanceof ErroPedidosApi ? `${erro.status} ${erro.message}` : erro);
    return (
      <p role="alert" className="rounded-card bg-white p-6 text-body text-muted ring-1 ring-line">
        Não conseguimos carregar o seu pedido agora. Atualize a página em instantes ou fale com a loja pelo WhatsApp.
      </p>
    );
  }
  if (!pedido) notFound();

  const aviso = pedido.status === "aguardando" ? avisoDoPedido(new Date(pedido.criadoEm)) : null;
  const cancelado = pedido.status === "cancelado";
  const unidades = pedido.itens.reduce((s, i) => s + i.quantidade, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
      <div className="grid min-w-0 gap-6">
        <section aria-labelledby="estado-titulo" className="rounded-card bg-white p-5 ring-1 ring-line lg:p-8">
          <p className="text-eyebrow text-brand">Pedido {pedido.codigo}</p>
          <h2 id="estado-titulo" className="mt-1 text-h2 text-ink">
            {ROTULO_STATUS[pedido.status]}
          </h2>
          <p className="mt-2 text-body text-muted">{FRASE_DO_ESTADO[pedido.status]}</p>
          {cancelado && pedido.motivoCancelamento && (
            <p className="mt-2 text-body text-ink [overflow-wrap:anywhere]">Motivo: {pedido.motivoCancelamento}</p>
          )}

          {aviso && (
            <div role="status" className="mt-5 rounded-btn bg-tint px-4 py-3">
              <p className="text-small font-bold text-ink">{aviso.titulo}</p>
              <p className="mt-1 text-small text-ink">{aviso.texto}</p>
            </div>
          )}

          {!cancelado && (
            <div className="mt-6 border-t border-line pt-6">
              <Linha pedido={pedido} />
            </div>
          )}
          {cancelado && (
            <p className="mt-5 flex items-center gap-2 text-small font-bold text-[#b42318]">
              <X aria-hidden className="size-4" />
              Pedido cancelado
            </p>
          )}
        </section>

        <section aria-labelledby="itens-titulo" className="rounded-card bg-white p-5 ring-1 ring-line lg:p-8">
          <h2 id="itens-titulo" className="text-h3 text-ink">
            Itens do pedido
          </h2>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {pedido.itens.map((i) => (
              <li key={i.codigo} className="flex items-start justify-between gap-4 py-3 text-body">
                <span className="min-w-0 text-ink [overflow-wrap:anywhere]">
                  <span className="font-bold tabular-nums">{i.quantidade}x</span> {i.nome}
                </span>
                <span className="shrink-0 text-muted tabular-nums">{formatarPreco(i.preco * i.quantidade)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-muted">
              Total ({unidades} {unidades === 1 ? "unidade" : "unidades"})
            </span>
            <span className="text-[24px] leading-8 font-extrabold text-ink tabular-nums">{formatarPreco(pedido.total)}</span>
          </p>
          <p className="mt-2 text-small text-muted">Pagamento na loja, na retirada. Preços e estoque são confirmados pela loja.</p>
        </section>
      </div>

      <aside aria-labelledby="loja-titulo" className="rounded-card bg-white p-5 ring-1 ring-line lg:sticky lg:top-[104px] lg:p-6">
        <h2 id="loja-titulo" className="text-h3 text-ink">
          Onde retirar
        </h2>
        <p className="mt-3 flex items-start gap-2 text-body text-ink">
          <MapPin aria-hidden className="mt-1 size-4 shrink-0 text-brand" />
          {contato.endereco}
        </p>
        <p className="mt-2 text-small text-muted">
          Retirada de segunda a sexta, das 8h às 17h30.
        </p>
        <div className="mt-5 grid gap-3">
          <Button
            href={whatsappLink(contato.whatsapp, `Olá! Estou falando sobre o pedido ${pedido.codigo} feito pelo site.`)}
            variante="whatsapp"
            tamanho="lg"
            larguraTotal
            icone={<WhatsAppIcon className="size-5" />}
          >
            Falar com a loja
          </Button>
          <Button href={contato.mapsUrl} variante="contorno" larguraTotal>
            Como chegar
          </Button>
        </div>
      </aside>
    </div>
  );
}

export default function PedidoPage(props: PageProps<"/pedido/[id]">) {
  return (
    <div className="bg-tint">
      <div className="container-site pt-4 pb-16 lg:pt-6 lg:pb-24">
        <Migalhas itens={[{ nome: "Início", href: "/" }, { nome: "Acompanhar pedido" }]} />
        <h1 className="mt-1 mb-6 text-[26px] leading-8 font-extrabold tracking-tight text-ink lg:mt-2 lg:mb-8 lg:text-[34px] lg:leading-[42px]">
          Acompanhar pedido
        </h1>
        <Suspense fallback={<div aria-busy="true" aria-label="Carregando pedido" className="h-72 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />}>
          <Conteudo params={props.params} />
        </Suspense>
      </div>
    </div>
  );
}
