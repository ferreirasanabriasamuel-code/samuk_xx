/**
 * BOTÓN FLOTANTE DE WHATSAPP — fijo en la esquina inferior derecha.
 *
 * Abre el chat directo de la marca (número y enlace en site.contact.whatsapp)
 * en una pestaña nueva. Queda por debajo del menú móvil y de la cabecera
 * para no interferir con ellos. Los estilos viven en globals.css (.wa-btn).
 */

import { site } from "@/config/site";
import { WhatsAppIcon } from "@/components/ui/icons";

export function WhatsAppButton() {
  return (
    <a
      href={site.contact.whatsapp.href}
      target="_blank"
      rel="noopener noreferrer"
      className="wa-btn"
      aria-label={`Escríbenos por WhatsApp — ${site.contact.whatsapp.number}`}
      title="Escríbenos por WhatsApp"
    >
      <WhatsAppIcon />
    </a>
  );
}
