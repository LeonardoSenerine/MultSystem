import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_PAINEL, cookieValido } from "@/lib/painel-auth";
import { lerCookieConta } from "@/lib/conta-seguranca";

/**
 * Primeira barreira do painel e da "Minha conta": sem cookie válido, /painel e /conta respondem com um
 * redirecionamento de verdade (307) para o login. As páginas e as actions conferem a sessão de novo
 * (exigirPainel, exigirConta), então isto não é a única defesa. As outras páginas de /conta (criar, entrar,
 * esqueci) são públicas e nem passam por aqui.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/conta") {
    const valido = lerCookieConta(request.cookies.get("conta")?.value, process.env.CONTA_SEGREDO?.trim() || undefined);
    return valido ? NextResponse.next() : NextResponse.redirect(new URL("/conta/entrar", request.url));
  }
  if (pathname.startsWith("/painel/login")) return NextResponse.next();
  if (cookieValido(request.cookies.get(COOKIE_PAINEL)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/painel/login", request.url));
}

export const config = {
  matcher: ["/painel", "/painel/:path*", "/conta"],
};
