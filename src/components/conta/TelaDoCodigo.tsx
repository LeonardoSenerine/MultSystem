"use client";

import { Download, KeyRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { botaoPrimario, botaoSecundario } from "@/components/conta/estilos";

/**
 * A tela de destaque do código de recuperação (cadastro, troca de senha pelo código, "novo código"): o código grande,
 * "Copiar", "Baixar (.txt)" e "Já guardei". O código só aparece uma vez: quem usa esta tela não o guarda em lugar
 * nenhum, e ele não é gravado em log.
 */
export function TelaDoCodigo({ codigo, titulo = "Seu código de recuperação", continuar = "Já guardei", aoContinuar }: { codigo: string; titulo?: string; continuar?: string; aoContinuar: () => void }) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const [copiado, setCopiado] = useState(false);
  const [semCopia, setSemCopia] = useState(false);

  // Leva o foco (e o leitor de tela) para o código assim que ele aparece.
  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!copiado) return;
    const t = window.setTimeout(() => setCopiado(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setSemCopia(false);
    } catch {
      // Sem permissão para copiar: o código fica selecionado para a pessoa copiar na mão.
      setSemCopia(true);
      const alvo = document.getElementById("codigo-de-recuperacao");
      if (alvo) {
        const faixa = document.createRange();
        faixa.selectNodeContents(alvo);
        const selecao = window.getSelection();
        selecao?.removeAllRanges();
        selecao?.addRange(faixa);
      }
    }
  }

  function baixar() {
    const texto = `Multsystems: código de recuperação da sua conta\r\n\r\n${codigo}\r\n\r\nCom ele você troca a senha sozinho, a qualquer hora, em /conta/esqueci.\r\nGuarde em lugar seguro e não compartilhe.\r\n`;
    const url = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "codigo-de-recuperacao-multsystems.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="erro-campo">
      <span aria-hidden className="grid size-14 place-items-center rounded-full bg-tint text-brand">
        <KeyRound className="size-7" />
      </span>
      <h2 ref={tituloRef} tabIndex={-1} className="mt-4 text-h3 text-ink outline-none">
        {titulo}
      </h2>
      <p id="codigo-de-recuperacao" className="mt-4 rounded-btn bg-tint px-3 py-5 text-center font-mono text-[26px] leading-8 font-extrabold tracking-wider break-all text-ink select-all sm:text-[32px] sm:leading-10">
        {codigo}
      </p>
      <p role="note" className="mt-4 rounded-btn bg-[#fff8e1] px-4 py-3 text-body font-semibold text-ink">
        Guarde este código. Com ele você troca a senha sozinho, a qualquer hora. Ele não aparece de novo.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={copiar} className={botaoSecundario}>
          {copiado ? "Copiado!" : "Copiar"}
        </button>
        <button type="button" onClick={baixar} className={botaoSecundario}>
          <Download aria-hidden className="size-4" />
          Baixar (.txt)
        </button>
      </div>
      <span role="status" className="sr-only">
        {copiado ? "Código copiado" : ""}
      </span>
      {semCopia && <p className="mt-2 text-small text-muted">Não foi possível copiar sozinho. O código está selecionado: copie com o teclado ou baixe o arquivo.</p>}

      <div className="mt-3">
        <button type="button" onClick={aoContinuar} className={botaoPrimario}>
          {continuar}
        </button>
      </div>
    </div>
  );
}
