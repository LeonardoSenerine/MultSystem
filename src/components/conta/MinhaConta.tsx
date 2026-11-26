"use client";

import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { PassoWhatsApp } from "@/components/conta/PassoWhatsApp";
import { TelaDoCodigo } from "@/components/conta/TelaDoCodigo";
import { avisoDeFalha, botaoPrimario, botaoSecundario, focarCampo } from "@/components/conta/estilos";
import { Campo, ariaCampo, classeCampo } from "@/components/forms/campos";
import { alterarSenhaAction, novoCodigoAction, pedirVerificacaoAction, sairAction } from "@/lib/conta-actions";
import { definirConta } from "@/lib/conta-cliente";
import { formatarWhatsapp, validarSenhaNova, type ContaCliente } from "@/lib/conta-regras";
import { useHidratado } from "@/lib/loja-local";

const dataLonga = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-6 border-t border-line pt-6 first:mt-0 first:border-t-0 first:pt-0">
      <h2 className="mb-3 text-small font-extrabold tracking-wide text-brand uppercase">{titulo}</h2>
      {children}
    </section>
  );
}

/** Sessão caiu (outra aba trocou a senha, por exemplo): volta para o login. */
function useVoltarAoLogin() {
  const router = useRouter();
  return () => {
    definirConta(null);
    router.push("/conta/entrar");
  };
}

// ---------- Pedidos antigos ----------

function PedidosAntigos({ conta, whatsappLoja }: { conta: ContaCliente; whatsappLoja: string }) {
  const voltarAoLogin = useVoltarAoLogin();
  const [numero, setNumero] = useState<string | null>(conta.verificacaoPendente?.numero ?? null);
  const [verificada, setVerificada] = useState(conta.verificada);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");

  async function trazer() {
    setEnviando(true);
    setFalha("");
    try {
      const r = await pedirVerificacaoAction();
      if (r.ok && "numero" in r) setNumero(r.numero);
      else if (r.ok) setVerificada(true);
      else if (r.semSessao) voltarAoLogin();
      else setFalha(r.erro ?? "Não foi possível agora. Tente de novo.");
    } catch {
      setFalha("Não foi possível agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (verificada) {
    return (
      <p className="text-body text-ink">
        Sua conta está verificada: você vê aqui todos os pedidos feitos com este WhatsApp, inclusive os de antes de criar a conta.
      </p>
    );
  }

  if (numero) {
    return (
      <PassoWhatsApp
        whatsappLoja={whatsappLoja}
        numero={numero}
        mensagem={`Confirmar minha conta ${numero}`}
        rodape="Depois de confirmada, todos os pedidos feitos com este WhatsApp aparecem em Meus pedidos. O pedido vale por 48 horas. Se o atendimento automático estiver desligado, a loja confirma assim que puder."
      />
    );
  }

  return (
    <div>
      <p className="text-body text-ink">
        Os pedidos feitos com este número sem conta, ou em outro aparelho, só aparecem depois que a sua conta for verificada. É rápido: você manda uma mensagem para a loja a partir do seu WhatsApp.
      </p>
      {falha && (
        <p role="alert" className={`${avisoDeFalha} mt-3`}>
          {falha}
        </p>
      )}
      <div className="mt-4">
        <button type="button" onClick={trazer} disabled={enviando} className={botaoSecundario}>
          {enviando ? "Aguarde…" : "Trazer meus pedidos antigos"}
        </button>
      </div>
    </div>
  );
}

// ---------- Alterar senha ----------

function AlterarSenha() {
  const id = useId();
  const voltarAoLogin = useVoltarAoLogin();
  const hidratado = useHidratado();
  const [erros, setErros] = useState<Partial<Record<"atual" | "nova" | "confirmar", string>>>({});
  const [falha, setFalha] = useState("");
  const [pronto, setPronto] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: typeof erros = {};
    if (!d.atual) novos.atual = "Informe a senha atual.";
    const regras = validarSenhaNova(d.nova, d.confirmar);
    if (regras.senha) novos.nova = regras.senha;
    if (regras.confirmar) novos.confirmar = regras.confirmar;
    setErros(novos);
    setFalha("");
    setPronto(false);
    const primeiro = (["atual", "nova", "confirmar"] as const).find((c) => novos[c]);
    if (primeiro) return focarCampo(form, primeiro);

    setEnviando(true);
    try {
      const r = await alterarSenhaAction({ atual: d.atual, nova: d.nova, confirmar: d.confirmar });
      if (r.ok) {
        form.reset();
        setPronto(true);
        return;
      }
      if (r.semSessao) return voltarAoLogin();
      if (r.campos) {
        setErros(r.campos as typeof erros);
        const primeiroDoServidor = Object.keys(r.campos)[0];
        if (primeiroDoServidor) focarCampo(form, primeiroDoServidor);
        return;
      }
      setFalha(r.erro ?? "Não foi possível alterar a senha agora. Tente de novo.");
    } catch {
      setFalha("Não foi possível alterar a senha agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="erro-campo grid gap-4">
      <Campo id={`${id}-atual`} rotulo="Senha atual" erro={erros.atual}>
        <input id={`${id}-atual`} name="atual" type="password" autoComplete="current-password" enterKeyHint="next" maxLength={200} className={`${classeCampo} h-12`} {...ariaCampo(`${id}-atual`, erros.atual)} />
      </Campo>
      <Campo id={`${id}-nova`} rotulo="Nova senha" erro={erros.nova} dica="6 ou mais caracteres.">
        <input id={`${id}-nova`} name="nova" type="password" autoComplete="new-password" enterKeyHint="next" maxLength={200} className={`${classeCampo} h-12`} {...ariaCampo(`${id}-nova`, erros.nova)} />
      </Campo>
      <Campo id={`${id}-confirmar`} rotulo="Confirmar nova senha" erro={erros.confirmar}>
        <input id={`${id}-confirmar`} name="confirmar" type="password" autoComplete="new-password" enterKeyHint="done" maxLength={200} className={`${classeCampo} h-12`} {...ariaCampo(`${id}-confirmar`, erros.confirmar)} />
      </Campo>
      {falha && (
        <p role="alert" className={avisoDeFalha}>
          {falha}
        </p>
      )}
      {pronto && (
        <p role="status" className="erro-campo rounded-btn bg-[#e6f6ef] px-4 py-3 text-small font-semibold text-[#00734c]">
          Senha alterada. A nova senha já vale e as outras sessões foram desconectadas.
        </p>
      )}
      <button type="submit" disabled={enviando || !hidratado} className={botaoPrimario}>
        {enviando ? "Alterando…" : "Alterar senha"}
      </button>
    </form>
  );
}

// ---------- Código de recuperação ----------

function CodigoDeRecuperacao({ criadaEm: inicial }: { criadaEm: string }) {
  const id = useId();
  const voltarAoLogin = useVoltarAoLogin();
  const [criadaEm, setCriadaEm] = useState(inicial);
  const [pedindo, setPedindo] = useState(false);
  const [novo, setNovo] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function gerar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const senha = String(new FormData(form).get("senha") ?? "");
    if (!senha) {
      setErro("Informe a senha atual.");
      return focarCampo(form, "senha");
    }
    setErro("");
    setEnviando(true);
    try {
      const r = await novoCodigoAction({ senha });
      if (r.ok) {
        definirConta(r.conta);
        setCriadaEm(r.conta.recuperacaoCriadaEm);
        setNovo(r.codigo);
        return;
      }
      if (r.semSessao) return voltarAoLogin();
      setErro(r.campos?.senha ?? r.erro ?? "Não foi possível gerar o código agora. Tente de novo.");
      focarCampo(form, "senha");
    } catch {
      setErro("Não foi possível gerar o código agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (novo !== null) {
    return (
      <TelaDoCodigo
        codigo={novo}
        titulo="Seu novo código de recuperação"
        aoContinuar={() => {
          setNovo(null);
          setPedindo(false);
        }}
      />
    );
  }

  return (
    <div>
      <p className="text-body text-ink">Código de recuperação: criado em {dataLonga(criadaEm)}</p>
      <p className="mt-1 text-small text-muted">Com ele você troca a senha sozinho, a qualquer hora. Gerar um novo invalida o anterior.</p>
      {pedindo ? (
        <form onSubmit={gerar} noValidate className="erro-campo mt-4 grid gap-4">
          <Campo id={`${id}-senha`} rotulo="Senha atual" erro={erro}>
            <input id={`${id}-senha`} name="senha" type="password" autoComplete="current-password" enterKeyHint="done" maxLength={200} autoFocus className={`${classeCampo} h-12`} {...ariaCampo(`${id}-senha`, erro)} />
          </Campo>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="submit" disabled={enviando} className={botaoPrimario}>
              {enviando ? "Gerando…" : "Gerar novo código"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPedindo(false);
                setErro("");
              }}
              className={botaoSecundario}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4">
          <button type="button" onClick={() => setPedindo(true)} className={botaoSecundario}>
            Gerar novo código de recuperação
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- A página ----------

/** "Minha conta": nome, WhatsApp e verificação, alterar senha, código de recuperação e sair. */
export function MinhaConta({ conta, whatsappLoja }: { conta: ContaCliente; whatsappLoja: string }) {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);

  // O topo e o carrinho sabem quem está conectado.
  useEffect(() => {
    definirConta(conta);
  }, [conta]);

  async function sair() {
    setSaindo(true);
    try {
      await sairAction();
    } finally {
      definirConta(null);
      router.push("/");
    }
  }

  return (
    <>
      <Secao titulo="Seus dados">
        <dl className="grid gap-3 text-body">
          <div>
            <dt className="text-small font-semibold text-muted">Nome</dt>
            <dd className="font-bold text-ink [overflow-wrap:anywhere]">{conta.nome}</dd>
          </div>
          <div>
            <dt className="text-small font-semibold text-muted">WhatsApp</dt>
            <dd className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold text-ink">
              <span className="tabular-nums">{formatarWhatsapp(conta.whatsapp)}</span>
              {conta.verificada && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f6ef] px-3 py-1 text-small font-bold text-[#00734c]">
                  <BadgeCheck aria-hidden className="size-4" />
                  Verificada
                </span>
              )}
            </dd>
          </div>
        </dl>
        <div className="mt-4">
          <Link href="/meus-pedidos" className={botaoPrimario}>
            Ver meus pedidos
          </Link>
        </div>
      </Secao>

      <Secao titulo="Pedidos antigos">
        <PedidosAntigos conta={conta} whatsappLoja={whatsappLoja} />
      </Secao>

      <Secao titulo="Alterar senha">
        <AlterarSenha />
      </Secao>

      <Secao titulo="Código de recuperação">
        <CodigoDeRecuperacao criadaEm={conta.recuperacaoCriadaEm} />
      </Secao>

      <Secao titulo="Sessão">
        <button type="button" onClick={sair} disabled={saindo} className={botaoSecundario}>
          {saindo ? "Saindo…" : "Sair"}
        </button>
      </Secao>
    </>
  );
}
