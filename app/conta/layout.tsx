import type { Metadata } from "next";
import type { ReactNode } from "react";

/** Todas as páginas da conta ficam fora do Google (e fora do sitemap, e bloqueadas no robots.ts). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ContaLayout({ children }: { children: ReactNode }) {
  return children;
}
