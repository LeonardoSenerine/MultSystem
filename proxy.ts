import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_PAINEL, cookieValido } from "@/lib/painel-auth";

/**
 * Primeira barreira do painel: sem cookie válido, /painel responde com um redirecionamento de verdade (307)
 * para o login. As páginas e as actions conferem o cookie de novo (exigirPainel), então isto não é a única defesa.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/painel/login")) return NextResponse.next();
  if (cookieValido(request.cookies.get(COOKIE_PAINEL)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/painel/login", request.url));
}

export const config = {
  matcher: ["/painel", "/painel/:path*"],
};
