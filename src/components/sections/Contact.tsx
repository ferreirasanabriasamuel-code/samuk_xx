/**
 * CONTACTO — dos columnas: por un lado el trato directo (email y redes),
 * por otro la newsletter con campos de solo-subrayado.
 *
 * Pendiente de conectar: el formulario aún no envía (estructura visual
 * completa). Enlázalo con tu servicio de email (Buttondown, Mailchimp,
 * Brevo...) marcado abajo con el comentario `TODO: conectar`.
 */

import { site } from "@/config/site";

export function Contact() {
  return (
    <section id="contacto" className="wrap scroll-mt-20 py-24 md:py-36">
      <div className="grid gap-16 md:grid-cols-2">
        {/* Trato directo — ceja en acento caligráfico (Ms Madi / Brittany Signature) */}
        <div>
          <p className="u-script text-[clamp(1.5rem,3vw,2rem)] leading-[1.1] text-muted">
            {site.contact.eyebrow}
          </p>
          <h2 className="mt-6 text-4xl font-extrabold uppercase tracking-tight">
            {site.contact.title}
          </h2>
          <p className="u-body mt-5 max-w-sm text-muted">{site.contact.intro}</p>
          {/* Correo y teléfono de contacto */}
          <div className="mt-8 flex flex-col items-start gap-3">
            <a href={`mailto:${site.contact.email}`} className="u-label link-draw">
              {site.contact.email}
            </a>
            <a href={site.contact.phoneHref} className="u-label link-draw">
              {site.contact.phone}
            </a>
          </div>
          <ul className="mt-6 flex flex-wrap gap-6">
            {site.contact.social.map((s) => (
              <li key={s.label}>
                <a href={s.href} className="u-label link-draw text-muted">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Newsletter — alineada arriba con el bloque de contacto,
             para que ambas columnas compartan la línea de arranque */}
        <div>
          <p className="u-strong">{site.contact.newsletterLabel}</p>
          {/* TODO: conectar con el servicio de email — action/method */}
          <form className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="newsletter-email" className="u-micro block text-muted">
                Email
              </label>
              <input
                id="newsletter-email"
                name="email"
                type="email"
                required
                placeholder={site.contact.newsletterPlaceholder}
                className="field mt-2"
                autoComplete="email"
              />
            </div>
            <button type="submit" className="btn btn-primary shrink-0">
              {site.contact.newsletterCta}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
