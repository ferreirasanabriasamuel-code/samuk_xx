/**
 * Pie de página: cuatro columnas de mayúsculas, fila social centrada
 * y el nombre de la marca en grande como cierre.
 *
 * Los enlaces sin destino real (guía de tallas, legal…) apuntan a "#"
 * y están pendientes de páginas — marca el hueco para tus secciones.
 */

import { site } from "@/config/site";
import { Logo } from "@/components/ui/Logo";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Tienda",
    links: [
      { label: "Catálogo", href: "#catalogo" },
      { label: "Personalización", href: "#personalizacion" },
      { label: "Contacto", href: "#contacto" },
    ],
  },
  {
    title: "Ayuda",
    links: [
      { label: "Guía de tallas", href: "#" }, // ← hueco: página pendiente
      { label: "Envíos y devoluciones", href: "#" },
      { label: "Cuidado de la prenda", href: "#" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Aviso legal", href: "#" }, // ← hueco: página pendiente
      { label: "Privacidad", href: "#" },
      { label: "Cookies", href: "#" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-hairline">
      {/* Columnas */}
      <div className="wrap grid gap-12 py-16 sm:grid-cols-2 md:grid-cols-4">
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="u-col-title">{col.title}</p>
            <ul className="mt-5 space-y-5">
              {col.links.map((link) => (
                <li key={link.label}>
                  <a href={link.href} className="u-label link-draw text-muted">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {/* Columna de contacto — mismo borde inferior que el resto:
             el cierre del bloque comparte línea con las demás columnas */}
        <div className="flex flex-col">
          <p className="u-col-title">Síguenos</p>
          <ul className="mt-5 space-y-5">
            {site.contact.social.map((s) => (
              <li key={s.label}>
                <a href={s.href} className="u-label link-draw text-muted">
                  {s.label}
                </a>
              </li>
            ))}
            <li>
              <a href={`mailto:${site.contact.email}`} className="u-label link-draw text-muted">
                {site.contact.email}
              </a>
            </li>
            <li>
              <a href={site.contact.phoneHref} className="u-label link-draw text-muted">
                {site.contact.phone}
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Cierre: la marca en grande — isotipo a la izquierda, la misma
          proporción del lockup del header y del hero (~100% de las
          mayúsculas de Signature Brush) */}
      <div className="border-t border-hairline">
        <div className="wrap flex items-center justify-center gap-[0.32em] py-[clamp(2.5rem,6vw,4rem)]">
          <Logo className="w-auto shrink-0" style={{ height: "clamp(2.9rem,9.1vw,9.1rem)" }} aria-hidden="true" />
          <p className="u-display">
            {site.brandName}
          </p>
        </div>
      </div>

      {/* Línea final — margen extra a la derecha en escritorio para
          no quedar bajo el botón flotante de WhatsApp */}
      <div className="border-t border-hairline">
        <div className="wrap flex flex-col items-center justify-between gap-3 py-6 text-center sm:flex-row sm:text-left">
          <p className="u-micro text-muted">
            © {new Date().getFullYear()} {site.brandName} — {site.footer.note}
          </p>
          <p className="u-micro text-muted sm:mr-20">Blanco y negro · {site.claim}</p>
        </div>
      </div>
    </footer>
  );
}
