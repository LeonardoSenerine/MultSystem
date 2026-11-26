import { WhatsAppIcon } from "@/components/icones-marca";
import { botaoWhatsApp } from "@/components/conta/estilos";
import { whatsappLink } from "@/lib/whatsapp";

/**
 * O passo "mande esta mensagem para a loja, a partir do seu número": usado na troca de senha pelo WhatsApp (T-4821)
 * e em "Trazer meus pedidos antigos" (V-1234). O botão verde abre o wa.me da loja com a mensagem já escrita.
 */
export function PassoWhatsApp({
  whatsappLoja,
  mensagem,
  numero,
  rodape,
}: {
  whatsappLoja: string;
  mensagem: string;
  numero: string;
  rodape: string;
}) {
  return (
    <div className="erro-campo">
      <p className="text-body text-ink">
        Para confirmar, envie a mensagem abaixo para a loja pelo WhatsApp, <strong>a partir deste número</strong>. A confirmação é automática, a qualquer hora.
      </p>
      <p className="mt-3 rounded-btn bg-tint px-4 py-3 text-body font-semibold text-ink [overflow-wrap:anywhere]">
        {mensagem}
      </p>
      <p className="mt-1 text-small text-muted">Número do pedido: {numero}</p>
      <div className="mt-4">
        <a href={whatsappLink(whatsappLoja, mensagem)} target="_blank" rel="noopener noreferrer" className={botaoWhatsApp}>
          <WhatsAppIcon className="size-5" />
          Enviar pelo WhatsApp
        </a>
      </div>
      <p className="mt-3 text-small text-muted">{rodape}</p>
    </div>
  );
}
