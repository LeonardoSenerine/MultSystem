import type { Metadata } from "next";
import { CalendarDays, Clock, MapPin, type LucideIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/Button";
import { Migalhas } from "@/components/Migalhas";
import { AtualizarSozinho } from "@/components/painel/AtualizarSozinho";
import { BarraDoPedido } from "@/components/pedido/BarraDoPedido";
import { BotaoContatoPedido } from "@/components/pedido/BotaoContatoPedido";
import { CopiarCodigo } from "@/components/pedido/CopiarCodigo";
import { LinhaDoTempo } from "@/components/pedido/LinhaDoTempo";
import { EditarPedido } from "@/components/pedido/EditarPedido";
import { EtiquetaEtapa } from "@/components/pedido/EtiquetaEtapa";
import { getContato } from "@/lib/dados";
import { formatarPreco } from "@/lib/formato";
import { ErroPedidosApi, buscarPedido, retiradaConfigurada } from "@/lib/pedidos-api";
import { ETAPAS, FAIXA_RETIRADA, avisoDoPedido, rotulosDaData, situacaoDaRetirada, type Pedido } from "@/lib/retirada";

/** Quadro de informação do cartão de estado: todos com o mesmo tamanho, margem, ícone e tipografia. */
function Quadro({ icone: Icone, titulo, texto, papel }: { icone: LucideIcon; titulo: string; texto: string; papel?: "status" }) {
  return (
    <div role={papel} className="flex items-start gap-3 rounded-btn bg-tint px-4 py-3">
      <Icone aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
      <div className="min-w-0">
        <p className="text-small font-bold text-ink">{titulo}</p>
        <p className="mt-0.5 text-body text-ink">{texto}</p>
      </div>
    </div>
  );
}

/**
 * Destaque do dia de retirada no cartão do cliente. Se a data marcada já passou, não mostra uma data velha:
 * pronto → "já pode retirar"; ainda em separação → a loja combina a nova data. (A página é dinâmica: `new Date()` é o agora.)
 */
function textoDaRetirada(pedido: Pedido, horario: string): string {
  if (!pedido.retirada) return "Dia não informado";
  const { rotuloLongo } = rotulosDaData(pedido.retirada.data);
  switch (situacaoDaRetirada(pedido.retirada.data, new Date())) {
    case "hoje":
      return `Retire hoje, ${rotuloLongo} · ${horario}`;
    case "amanha":
      return `Retire amanhã, ${rotuloLongo} · ${horario}`;
    case "atrasado":
      return pedido.status === "pronto"
        ? `Já pode retirar, no horário da loja · ${horario}`
        : `A retirada estava marcada para ${rotuloLongo}. A loja combina a nova data com você pelo WhatsApp.`;
    default:
      return `Retire na ${rotuloLongo} · ${horario}`;
  }
}

export const metadata: Metadata = {
  title: "Acompanhar pedido",
  robots: { index: false, follow: false },
};

// O endereço do pedido é secreto e sem lista de ids conhecidos: não há como pré-renderizar a página, e o
// cabeçalho do site (que lê o endereço) espera o pedido do usuário. É uma página dinâmica de propósito.
export const instant = false;

const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
/** "Ver histórico": abre e fecha; lista cada etapa com o horário e também as edições do pedido. */
function Historico({ pedido }: { pedido: Pedido }) {
  return (
    <details className="mt-4 text-small text-muted">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-brand">Ver histórico</summary>
      <ol className="grid gap-1.5 pb-1 text-ink">
        {pedido.historico.map((h, n) => (
          <li key={n} className="[overflow-wrap:anywhere]">
            {h.evento === "editado" ? (
              <>
                <span className="font-semibold">Pedido alterado {h.por === "loja" ? "pela loja" : "por você"}</span> · {quando.format(new Date(h.em))}
                {h.resumo ? <span className="block text-muted">{h.resumo}</span> : null}
              </>
            ) : (
              <>
                <EtiquetaEtapa status={h.status} className="mr-1.5 align-middle" /> {quando.format(new Date(h.em))}
              </>
            )}
          </li>
        ))}
      </ol>
    </details>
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
  const emAndamento = pedido.status === "aguardando" || pedido.status === "confirmado" || pedido.status === "pronto";
  const podeEditar = pedido.status === "aguardando" || pedido.status === "confirmado";
  const unidades = pedido.itens.reduce((s, i) => s + i.quantidade, 0);
  const etapa = ETAPAS[pedido.status];
  const Icone = etapa.icone;
  const horario = FAIXA_RETIRADA.replace(/^das /, "");

  return (
    <>
      {/* Com o pedido em andamento, a página se atualiza sozinha a cada 60 s para mostrar a mudança de estado. */}
      {emAndamento && <AtualizarSozinho />}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        <div className="grid min-w-0 gap-4 lg:gap-6">
          <section aria-labelledby="estado-titulo" className="rounded-card bg-white p-5 ring-1 ring-line lg:p-8">
            <div className="-mx-5 -mt-5 mb-4 flex items-center gap-3 rounded-t-card bg-tint px-5 py-4 md:gap-4 lg:-mx-8 lg:-mt-8 lg:px-8">
              <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-full md:size-16 ${etapa.cor.pilula}`}>
                <Icone className="size-6 md:size-8" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-1 text-eyebrow text-muted">
                  <span>Pedido {pedido.codigo}</span>
                  <CopiarCodigo codigo={pedido.codigo} className="-my-2" />
                </p>
                <h2 id="estado-titulo" className="text-[22px] leading-7 font-extrabold tracking-tight text-balance text-ink min-[380px]:text-[24px] min-[380px]:leading-8 md:text-[28px] md:leading-9">
                  {etapa.longo}
                </h2>
              </div>
            </div>

            {/* Tudo na mesma margem e na mesma largura: a frase e, embaixo, quadros iguais (ícone + título + texto). */}
            <div className="grid gap-3">
              <p className="text-body text-ink">{etapa.frase}</p>
              {cancelado && pedido.motivoCancelamento && <p className="text-body text-ink [overflow-wrap:anywhere]">Motivo: {pedido.motivoCancelamento}</p>}

              {!cancelado && pedido.status !== "retirado" && (
                <Quadro icone={CalendarDays} titulo="Dia da retirada" texto={textoDaRetirada(pedido, horario)} />
              )}
              {/* O aviso de dia e hora só aparece quando traz algo novo (pedido fora do horário ou no fim de semana);
                  dentro do horário ele repetiria a frase da etapa. */}
              {aviso && aviso.tipo !== "horario" && <Quadro icone={Clock} titulo={aviso.titulo} texto={aviso.texto} papel="status" />}
            </div>

            <div className="mt-5 border-t border-line pt-5">
              <LinhaDoTempo pedido={pedido} />
              <Historico pedido={pedido} />
            </div>          </section>

          <section aria-labelledby="itens-titulo" className="rounded-card bg-white p-5 ring-1 ring-line lg:p-8">
            <h2 id="itens-titulo" className="text-h3 text-ink">
              Itens do pedido
            </h2>
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {pedido.itens.map((i) => (
                <li key={i.codigo} className="flex items-start justify-between gap-4 py-3">
                  <span className="min-w-0 text-body text-ink">
                    <span className="line-clamp-2 [overflow-wrap:anywhere]">{i.nome}</span>
                    <span className="mt-0.5 block text-small text-muted tabular-nums">
                      {i.quantidade} × {formatarPreco(i.preco)}
                    </span>
                  </span>
                  <span className="shrink-0 text-body font-semibold text-ink tabular-nums">{formatarPreco(i.preco * i.quantidade)}</span>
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

            {podeEditar && (
              <div className="mt-5 border-t border-line pt-5">
                <EditarPedido pedido={pedido} />
              </div>
            )}
            {pedido.status === "pronto" && <p className="mt-5 border-t border-line pt-5 text-small text-ink">O pedido já está pronto. Para mudar algo, fale com a loja.</p>}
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
          <p className="mt-2 text-small text-muted">Retirada de segunda a sexta, {FAIXA_RETIRADA}.</p>
          <div className="mt-5 grid gap-3">
            <Button href={contato.mapsUrl} variante="contorno" tamanho="lg" larguraTotal>
              Como chegar
            </Button>
            {/* No celular, "Falar com a loja" fica na barra fixa do rodapé. */}
            <BotaoContatoPedido whatsapp={contato.whatsapp} codigo={pedido.codigo} status={pedido.status} className="w-full max-md:hidden" />
          </div>
        </aside>
      </div>

      <BarraDoPedido whatsapp={contato.whatsapp} codigo={pedido.codigo} status={pedido.status} podeEditar={podeEditar} />
    </>
  );
}
export default function PedidoPage(props: PageProps<"/pedido/[id]">) {
  return (
    <div className="bg-tint">
      <div className="container-site pt-4 pb-16 lg:pt-6 lg:pb-24">
        <Migalhas itens={[{ nome: "Início", href: "/" }, { nome: "Acompanhar pedido" }]} />
        <h1 className="sr-only md:not-sr-only mt-1 mb-6 text-[26px] leading-8 font-extrabold tracking-tight text-ink lg:mt-2 lg:mb-8 lg:text-[34px] lg:leading-[42px]">
          Acompanhar pedido
        </h1>
        <Suspense fallback={<div aria-busy="true" aria-label="Carregando pedido" className="h-72 animate-pulse rounded-card bg-white/70 ring-1 ring-line" />}>
          <Conteudo params={props.params} />
        </Suspense>
      </div>
    </div>
  );
}
