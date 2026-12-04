import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Não anuncia a tecnologia do servidor.
  poweredByHeader: false,
  // Cabeçalhos de segurança em todas as páginas. O link do pedido é secreto: o Referrer-Policy impede que ele vá
  // parar no endereço de origem de outro site.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          // Isola a janela do site de abas abertas por outros sites (e vice-versa).
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // CSP mínima, sem quebrar scripts: ninguém emoldura o site, sem <base> trocado e sem plugins.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        ],
      },
      {
        // Páginas e respostas de dados do cliente e do painel nunca ficam em cache de navegador ou de proxy.
        source: "/:rota(painel|conta|pedido|meus-pedidos)/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    // Fotos de produto do catálogo da loja.
    remotePatterns: [new URL("https://multsystems.com.br/focus/**")],
  },
  // Endereços do site antigo, para quem tem o link salvo e para o Google não cair em erro.
  async redirects() {
    return [
      { source: "/servicos", destination: "/assistencia", permanent: true },
      { source: "/escritorio", destination: "/empresas", permanent: true },
      // Os navegadores sempre pedem /favicon.ico; o ícone do site é o SVG, então aponta para ele (evita um 404 em toda visita).
      { source: "/favicon.ico", destination: "/icon.svg", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
