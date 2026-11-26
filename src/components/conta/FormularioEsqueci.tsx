"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { PassoWhatsApp } from "@/components/conta/PassoWhatsApp";
import { TelaDoCodigo } from "@/components/conta/TelaDoCodigo";
import { avisoDeFalha, botaoPrimario, botaoSecundario, focarCampo } from "@/components/conta/estilos";
import { Campo, ariaCampo, classeCampo, mascararTelefone } from "@/components/forms/campos";
import { pedirTrocaAction, recuperarComCodigoAction } from "@/lib/conta-actions";
import { validarSenhaNova, whatsappValido } from "@/lib/conta-regras";
import { useHidratado } from "@/lib/loja-local";

type Modo = "codigo" | "whatsapp";
type Campos = "whatsapp" | "codigo" | "nova" | "confirmar";
type Erros = Partial<Record<Campos, string>>;

const botaoDoModo = (ativo: boolean) =>
  `inline-flex min-h-12 items-center justify-center rounded-btn px-3 text-center text-[15px] leading-5 font-bold transition-colors ${
    ativo ? "bg-brand text-white" : "border border-line bg-white text-ink hover:border-brand hover:text-brand"
  }`;

/**
 * "Esqueci a senha", com dois caminhos sem custo e a qualquer hora:
 * A) o código de recuperação, mostrado no cadastro: a senha nova vale na hora e um código novo aparece (uma vez);
 * B) a confirmação pelo WhatsApp: cria o pedido T-1234 e a pessoa manda a mensagem da própria conta; o BotConversa
 *    aprova na hora (ou a loja aprova pelo painel). Número sem conta recebe a mesma tela, para não revelar quem tem conta.
 */
export function FormularioEsqueci({ whatsappLoja }: { whatsappLoja: string }) {
  const id = useId();
  const router = useRouter();
  // Antes de a página "acordar" o envio fica desligado: um envio nativo poria a senha no endereço da página.
  const hidratado = useHidratado();
  const [modo, setModo] = useState<Modo>("codigo");
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [novoCodigo, setNovoCodigo] = useState<string | null>(null);
  const [numeroDoPedido, setNumeroDoPedido] = useState<string | null>(null);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Erros = {};
    if (!whatsappValido(d.whatsapp)) novos.whatsapp = "Informe o WhatsApp com DDD.";
    if (modo === "codigo" && !d.codigo?.trim()) novos.codigo = "Informe o código de recuperação.";
    const regras = validarSenhaNova(d.nova, d.confirmar);
    if (regras.senha) novos.nova = regras.senha;
    if (regras.confirmar) novos.confirmar = regras.confirmar;
    setErros(novos);
    setFalha("");
    const primeiro = (["whatsapp", "codigo", "nova", "confirmar"] as Campos[]).find((c) => novos[c]);
    if (primeiro) return focarCampo(form, primeiro);

    setEnviando(true);
    try {
      if (modo === "codigo") {
        const r = await recuperarComCodigoAction({ whatsapp: d.whatsapp, codigo: d.codigo, nova: d.nova, confirmar: d.confirmar });
        if (r.ok) return setNovoCodigo(r.codigo);
        tratarFalha(r, form);
      } else {
        const r = await pedirTrocaAction({ whatsapp: d.whatsapp, nova: d.nova, confirmar: d.confirmar });
        if (r.ok) return setNumeroDoPedido(r.numero);
        tratarFalha(r, form);
      }
    } catch {
      setFalha("Não foi possível continuar agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  function tratarFalha(r: { campos?: Record<string, string>; erro?: string }, form: HTMLFormElement) {
    if (r.campos) {
      setErros(r.campos as Erros);
      const primeiro = Object.keys(r.campos)[0];
      if (primeiro) focarCampo(form, primeiro);
      return;
    }
    const mensagem = r.erro ?? "Não foi possível continuar agora. Tente de novo.";
    // O erro do código fica embaixo do próprio campo e leva o foco para ele.
    if (mensagem.startsWith("WhatsApp ou código")) {
      setErros({ codigo: mensagem });
      focarCampo(form, "codigo");
    } else {
      setFalha(mensagem);
    }
  }

  if (novoCodigo !== null) {
    return (
      <div className="mt-6">
        <p role="status" className="mb-4 rounded-btn bg-[#e6f6ef] px-4 py-3 text-body font-semibold text-[#00734c]">
          Pronto! Sua nova senha já vale.
        </p>
        <TelaDoCodigo codigo={novoCodigo} titulo="Este é o seu novo código de recuperação" continuar="Já guardei, entrar" aoContinuar={() => router.push("/conta/entrar")} />
      </div>
    );
  }

  if (numeroDoPedido !== null) {
    return (
      <div className="mt-6">
        <PassoWhatsApp
          whatsappLoja={whatsappLoja}
          numero={numeroDoPedido}
          mensagem={`Confirmar troca de senha ${numeroDoPedido}`}
          rodape="A senha antiga continua valendo até a confirmação. O pedido vale por 48 horas. Se o atendimento automático estiver desligado, a loja confirma assim que puder."
        />
        <div className="mt-4">
          <Link href="/conta/entrar" className={botaoSecundario}>
            Ir para Entrar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div role="group" aria-label="Como você quer trocar a senha?" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={modo === "codigo"}
          onClick={() => {
            setModo("codigo");
            setErros({});
            setFalha("");
          }}
          className={botaoDoModo(modo === "codigo")}
        >
          Tenho o código
        </button>
        <button
          type="button"
          aria-pressed={modo === "whatsapp"}
          onClick={() => {
            setModo("whatsapp");
            setErros({});
            setFalha("");
          }}
          className={botaoDoModo(modo === "whatsapp")}
        >
          Não tenho o código
        </button>
      </div>

      <p className="mt-4 text-small text-muted">
        {modo === "codigo"
          ? "Use o código de recuperação que apareceu quando você criou a conta. A troca vale na hora."
          : "Sem o código, você confirma pelo WhatsApp: manda uma mensagem para a loja a partir do seu número e a troca é confirmada automaticamente."}
      </p>

      <form onSubmit={enviar} noValidate className="erro-campo mt-4 grid gap-4">
        <Campo id={`${id}-whatsapp`} rotulo="WhatsApp com DDD" erro={erros.whatsapp}>
          <input
            id={`${id}-whatsapp`}
            name="whatsapp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
            placeholder="(11) 99999-9999"
            onInput={(e) => mascararTelefone(e.currentTarget)}
            className={`${classeCampo} h-12`}
            {...ariaCampo(`${id}-whatsapp`, erros.whatsapp)}
          />
        </Campo>
        {modo === "codigo" && (
          <Campo key="codigo" id={`${id}-codigo`} rotulo="Código de recuperação" erro={erros.codigo}>
            <input
              id={`${id}-codigo`}
              name="codigo"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="MULT-XXXX-XXXX"
              maxLength={30}
              className={`${classeCampo} h-12 font-mono uppercase placeholder:normal-case`}
              {...ariaCampo(`${id}-codigo`, erros.codigo)}
            />
          </Campo>
        )}
        <Campo id={`${id}-nova`} rotulo="Nova senha" erro={erros.nova} dica="6 ou mais caracteres.">
          <input
            id={`${id}-nova`}
            name="nova"
            type="password"
            autoComplete="new-password"
            enterKeyHint="next"
            maxLength={200}
            className={`${classeCampo} h-12`}
            {...ariaCampo(`${id}-nova`, erros.nova)}
          />
        </Campo>
        <Campo id={`${id}-confirmar`} rotulo="Confirmar nova senha" erro={erros.confirmar}>
          <input
            id={`${id}-confirmar`}
            name="confirmar"
            type="password"
            autoComplete="new-password"
            enterKeyHint="done"
            maxLength={200}
            className={`${classeCampo} h-12`}
            {...ariaCampo(`${id}-confirmar`, erros.confirmar)}
          />
        </Campo>
        {falha && (
          <p role="alert" className={avisoDeFalha}>
            {falha}
          </p>
        )}
        <button type="submit" disabled={enviando || !hidratado} className={botaoPrimario}>
          {enviando ? "Enviando…" : modo === "codigo" ? "Trocar senha" : "Pedir troca pelo WhatsApp"}
        </button>
        <p className="text-center text-small text-muted">
          Lembrou?{" "}
          <Link href="/conta/entrar" className="font-bold text-brand hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </div>
  );
}
