"use client";

/*
 * Quem está conectado, do ponto de vista do navegador. O cookie da sessão é httpOnly (o JavaScript não lê), então
 * o navegador pergunta ao servidor (GET /api/conta/atual) UMA vez por página aberta. Para quem nunca entrou, nem
 * isso: o cookie `conta_ativa` (sem dados, sem httpOnly) avisa se vale a pena perguntar.
 * Depois de entrar, criar a conta, sair ou trocar o código, quem fez a ação avisa por `definirConta`.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { ContaCliente } from "@/lib/conta-regras";

export type EstadoDaConta = { pronto: boolean; conta: ContaCliente | null };

const INICIAL: EstadoDaConta = { pronto: false, conta: null };
let estado: EstadoDaConta = INICIAL;
let iniciou = false;
const ouvintes = new Set<() => void>();

function mudar(novo: EstadoDaConta) {
  estado = novo;
  ouvintes.forEach((avisar) => avisar());
}

const temDica = () => /(?:^|;\s*)conta_ativa=1(?:;|$)/.test(document.cookie);

async function carregar() {
  if (!temDica()) return mudar({ pronto: true, conta: null });
  try {
    const r = await fetch("/api/conta/atual", { cache: "no-store" });
    const corpo = (await r.json().catch(() => null)) as { conectado?: boolean; conta?: ContaCliente } | null;
    mudar({ pronto: true, conta: corpo?.conectado && corpo.conta ? corpo.conta : null });
  } catch {
    // Sem resposta: trata como desconectado (a página de cada ação confere de novo no servidor).
    mudar({ pronto: true, conta: null });
  }
}

/** Quem fez a ação (entrar, criar, sair, novo código) informa o resultado, sem esperar outra pergunta ao servidor. */
export function definirConta(conta: ContaCliente | null) {
  iniciou = true;
  mudar({ pronto: true, conta });
}

/** { pronto, conta }: `pronto` é false no servidor e até o navegador saber; depois, `conta` é null se não há sessão. */
export function useConta(): EstadoDaConta {
  const atual = useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => void ouvintes.delete(avisar);
    },
    () => estado,
    () => INICIAL,
  );
  useEffect(() => {
    if (iniciou) return;
    iniciou = true;
    void carregar();
  }, []);
  return atual;
}
