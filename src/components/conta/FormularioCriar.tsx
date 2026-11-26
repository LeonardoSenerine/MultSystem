"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { TelaDoCodigo } from "@/components/conta/TelaDoCodigo";
import { avisoDeFalha, botaoPrimario, botaoSecundario, focarCampo } from "@/components/conta/estilos";
import { Campo, ariaCampo, classeCampo, mascararTelefone } from "@/components/forms/campos";
import { definirConta, useConta } from "@/lib/conta-cliente";
import { criarContaAction } from "@/lib/conta-actions";
import { validarSenhaNova, whatsappValido } from "@/lib/conta-regras";
import { useHidratado } from "@/lib/loja-local";

type Campos = "nome" | "whatsapp" | "senha" | "confirmar" | "aceite";
type Erros = Partial<Record<Campos, string>>;

/**
 * "Criar conta": nome, WhatsApp (com máscara), senha de 6 ou mais caracteres e confirmação, mais o aceite da Política
 * de Privacidade. Criou: a pessoa já fica conectada e vê o código de recuperação UMA vez; "Já guardei" leva ao destino.
 */
export function FormularioCriar({ destino }: { destino: string }) {
  const id = useId();
  const router = useRouter();
  const { pronto, conta } = useConta();
  // Antes de a página "acordar" o envio fica desligado: um envio nativo poria a senha no endereço da página.
  const hidratado = useHidratado();
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [jaExiste, setJaExiste] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState<string | null>(null);
  const criando = useRef(false);

  // Quem já está conectado não precisa criar outra conta. (Não vale durante a criação: aí a tela do código vem primeiro.)
  useEffect(() => {
    if (pronto && conta && !criando.current && codigo === null) router.replace("/conta");
  }, [pronto, conta, codigo, router]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Erros = {};
    if (d.nome.trim().length < 2) novos.nome = "Informe seu nome.";
    if (!whatsappValido(d.whatsapp)) novos.whatsapp = "Informe o WhatsApp com DDD.";
    const regras = validarSenhaNova(d.senha, d.confirmar);
    if (regras.senha) novos.senha = regras.senha;
    if (regras.confirmar) novos.confirmar = regras.confirmar;
    if (d.aceite !== "on") novos.aceite = "Marque que leu a Política de Privacidade.";
    setErros(novos);
    setFalha("");
    setJaExiste(false);
    const primeiro = Object.keys(novos)[0];
    if (primeiro) return focarCampo(form, primeiro);

    setEnviando(true);
    criando.current = true;
    try {
      const r = await criarContaAction({ nome: d.nome, whatsapp: d.whatsapp, senha: d.senha, confirmar: d.confirmar, aceite: true });
      if (r.ok) {
        definirConta(r.conta);
        setCodigo(r.codigo);
        return;
      }
      criando.current = false;
      if (r.existe) return setJaExiste(true);
      if (r.campos) {
        setErros(r.campos as Erros);
        const primeiroDoServidor = Object.keys(r.campos)[0];
        if (primeiroDoServidor) focarCampo(form, primeiroDoServidor);
        return;
      }
      setFalha(r.erro ?? "Não foi possível criar a conta agora. Tente de novo.");
    } catch {
      criando.current = false;
      setFalha("Não foi possível criar a conta agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (codigo !== null) {
    return <TelaDoCodigo codigo={codigo} titulo="Conta criada! Guarde seu código de recuperação" aoContinuar={() => router.push(destino)} />;
  }

  return (
    <form onSubmit={enviar} noValidate className="erro-campo mt-6 grid gap-4">
      <Campo id={`${id}-nome`} rotulo="Seu nome" erro={erros.nome}>
        <input id={`${id}-nome`} name="nome" autoComplete="name" enterKeyHint="next" maxLength={120} className={`${classeCampo} h-12`} {...ariaCampo(`${id}-nome`, erros.nome)} />
      </Campo>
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
      <Campo id={`${id}-senha`} rotulo="Senha" erro={erros.senha} dica="6 ou mais caracteres.">
        <input
          id={`${id}-senha`}
          name="senha"
          type="password"
          autoComplete="new-password"
          enterKeyHint="next"
          maxLength={200}
          className={`${classeCampo} h-12`}
          {...ariaCampo(`${id}-senha`, erros.senha)}
        />
      </Campo>
      <Campo id={`${id}-confirmar`} rotulo="Confirmar senha" erro={erros.confirmar}>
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

      <div>
        <label htmlFor={`${id}-aceite`} className="flex min-h-11 cursor-pointer items-start gap-3 text-small text-ink">
          <input id={`${id}-aceite`} name="aceite" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" {...ariaCampo(`${id}-aceite`, erros.aceite)} />
          <span>
            Li a{" "}
            <Link href="/privacidade" target="_blank" className="font-bold text-brand hover:underline">
              Política de Privacidade
            </Link>
          </span>
        </label>
        {erros.aceite && (
          <p id={`${id}-aceite-erro`} role="alert" className="erro-campo mt-1.5 text-small text-red-700">
            {erros.aceite}
          </p>
        )}
      </div>

      {jaExiste && (
        <div role="alert" className="erro-campo rounded-btn bg-[#fff8e1] p-4">
          <p className="text-body font-bold text-ink">Já existe uma conta com este WhatsApp</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Link href="/conta/entrar" className={botaoPrimario}>
              Entrar
            </Link>
            <Link href="/conta/esqueci" className={botaoSecundario}>
              Esqueci a senha
            </Link>
          </div>
        </div>
      )}
      {falha && (
        <p role="alert" className={avisoDeFalha}>
          {falha}
        </p>
      )}

      <button type="submit" disabled={enviando || !hidratado} className={botaoPrimario}>
        {enviando ? "Criando conta…" : "Criar conta"}
      </button>
      <p className="text-center text-small text-muted">
        Já tem conta?{" "}
        <Link href="/conta/entrar" className="font-bold text-brand hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
