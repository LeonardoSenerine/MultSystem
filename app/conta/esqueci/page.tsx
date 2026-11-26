import type { Metadata } from "next";
import { CartaoDaConta } from "@/components/conta/CartaoDaConta";
import { FormularioEsqueci } from "@/components/conta/FormularioEsqueci";
import { getContato } from "@/lib/dados";

export const metadata: Metadata = {
  title: "Esqueci a senha",
  robots: { index: false, follow: false },
};

export default function EsqueciPage() {
  return (
    <CartaoDaConta titulo="Esqueci a senha" subtitulo="Troque a senha sozinho, a qualquer hora, sem custo.">
      <FormularioEsqueci whatsappLoja={getContato().whatsapp} />
    </CartaoDaConta>
  );
}
