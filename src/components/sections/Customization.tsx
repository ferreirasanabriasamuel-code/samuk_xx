/**
 * PERSONALIZACIÓN — los tres pasos del encargo.
 * Cifras grandes, líneas finas, una columna por paso.
 */

import { site } from "@/config/site";

export function Customization() {
  return (
    <section id="personalizacion" className="scroll-mt-20 border-t border-hairline">
      <div className="wrap py-24 md:py-36">
        <header className="text-center">
          <p className="u-micro text-muted">{site.customization.eyebrow}</p>
          <h2 className="u-strong mt-2 text-[13px] tracking-[0.14em]">Cómo se personaliza</h2>
        </header>

        <ol className="mt-16 grid gap-10 md:grid-cols-3 md:gap-16">
          {site.customization.steps.map((step) => (
            <li key={step.number} className="border-t border-hairline pt-6">
              <p className="text-[56px] font-extrabold leading-none tracking-tight">
                {step.number}
              </p>
              <p className="u-strong mt-8">{step.title}</p>
              <p className="u-body mt-3 max-w-xs text-muted">{step.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 flex justify-center">
          <a href="#contacto" className="btn btn-primary">
            {site.customization.cta}
          </a>
        </div>
      </div>
    </section>
  );
}
