import { Package, UsersRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { listarPendencias } from "@/lib/contas-api";

/** A bolinha com o número de pedidos de troca e de verificação em aberto (some se não há nenhum ou se o servidor não responde). */
async function ContadorDePendencias({ ativa }: { ativa: boolean }) {
  let n = 0;
  try {
    n = (await listarPendencias()).length;
  } catch {
    return null;
  }
  if (n === 0) return null;
  return (
    <span
      aria-label={`${n} ${n === 1 ? "pedido" : "pedidos"} de conta para resolver`}
      className={`grid min-w-6 place-items-center rounded-full px-1.5 text-[13px] leading-6 tabular-nums ${ativa ? "bg-white/25" : "bg-brand text-white"}`}
    >
      {n}
    </span>
  );
}

const aba = (ativa: boolean) =>
  `inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] leading-5 font-bold transition-colors ${
    ativa ? "bg-navy text-white" : "bg-white text-ink ring-1 ring-line hover:text-brand"
  }`;

/** Troca entre as duas áreas do painel: "Pedidos" e "Contas". */
export function NavegacaoDoPainel({ atual }: { atual: "pedidos" | "contas" }) {
  return (
    <nav aria-label="Áreas do painel" className="mb-5 flex flex-wrap gap-2">
      <Link href="/painel" aria-current={atual === "pedidos" ? "page" : undefined} className={aba(atual === "pedidos")}>
        <Package aria-hidden className="size-4" />
        Pedidos
      </Link>
      <Link href="/painel/contas" aria-current={atual === "contas" ? "page" : undefined} className={aba(atual === "contas")}>
        <UsersRound aria-hidden className="size-4" />
        Contas
        <Suspense fallback={null}>
          <ContadorDePendencias ativa={atual === "contas"} />
        </Suspense>
      </Link>
    </nav>
  );
}
