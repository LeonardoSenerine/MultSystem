"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { avisoDeFalha, botaoPrimario, focarCampo, linkDeTexto } from "@/components/conta/estilos";
import { Campo, ariaCampo, classeCampo, mascararTelefone } from "@/components/forms/campos";
import { definirConta, useConta } from "@/lib/conta-cliente";
import { entrarAction } from "@/lib/conta-actions";
import { whatsappValido } from "@/lib/conta-regras";
import { useHidratado } from "@/lib/loja-local";

type Erros = Partial<Record<"whatsapp" | "senha", string>>;

/** "Entrar": WhatsApp e senha. Errou: "WhatsApp ou senha incorretos.", sem dizer qual dos dois. */
export function FormularioEntrar({ destino }: { destino: string }) {
  const id = useId();
  const router = useRouter();
  const { pronto, conta } = useConta();
  // Antes de a página "acordar" o envio fica desligado: um envio nativo poria a senha no endereço da página.
  const hidratado = useHidratado();
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Quem já está conectado vai direto para o destino.
  useEffect(() => {
    if (pronto && conta) router.replace(destino);
  }, [pronto, conta, destino, router]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const novos: Erros = {};
    if (!whatsappValido(d.whatsapp)) novos.whatsapp = "Informe o WhatsApp com DDD.";
    if (!d.senha) novos.senha = "Informe a senha.";
    setErros(novos);
    setFalha("");
    const primeiro = Object.keys(novos)[0];
    if (primeiro) return focarCampo(form, primeiro);

    setEnviando(true);
    try {
      const r = await entrarAction({ whatsapp: d.whatsapp, senha: d.senha });
      if (r.ok) {
        definirConta(r.conta);
        router.push(destino);
        return;
      }
      if (r.campos) {
        setErros(r.campos as Erros);
        const primeiroDoServidor = Object.keys(r.campos)[0];
        if (primeiroDoServidor) focarCampo(form, primeiroDoServidor);
        return;
      }
      // "WhatsApp ou senha incorretos." aparece embaixo da senha e leva o foco para ela.
      const mensagem = r.erro ?? "Não foi possível entrar agora. Tente de novo.";
      if (mensagem.startsWith("WhatsApp ou senha")) {
        setErros({ senha: mensagem });
        focarCampo(form, "senha");
      } else {
        setFalha(mensagem);
      }
    } catch {
      setFalha("Não foi possível entrar agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="erro-campo mt-6 grid gap-4">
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
      <Campo id={`${id}-senha`} rotulo="Senha" erro={erros.senha}>
        <input
          id={`${id}-senha`}
          name="senha"
          type="password"
          autoComplete="current-password"
          enterKeyHint="done"
          maxLength={200}
          className={`${classeCampo} h-12`}
          {...ariaCampo(`${id}-senha`, erros.senha)}
        />
      </Campo>
      {falha && (
        <p role="alert" className={avisoDeFalha}>
          {falha}
        </p>
      )}
      <button type="submit" disabled={enviando || !hidratado} className={botaoPrimario}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <Link href="/conta/esqueci" className={linkDeTexto}>
          Esqueci a senha
        </Link>
        <Link href="/conta/criar" className={linkDeTexto}>
          Criar conta
        </Link>
      </div>
    </form>
  );
}
