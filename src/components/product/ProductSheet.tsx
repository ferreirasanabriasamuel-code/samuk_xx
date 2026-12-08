/**
 * FICHA DE PRODUCTO — la vista individual de cada prenda.
 *
 * Recibe el producto resuelto por la página de servidor. Toda la
 * interacción es local (galería y talles): al conmutar el tema claro/
 * oscuro no se pierde nada, la ficha solo cambia de cara (tokens
 * canvas/ink/hairline de globals.css).
 *
 * La galería son las fotos reales del producto: la vista principal
 * (foto 900px) arriba y las miniaturas (foto -t.webp de 600px) abajo.
 */

"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/data/products";
import { categories } from "@/data/products";
import { WhatsAppIcon } from "@/components/ui/icons";
import { site } from "@/config/site";

/** WhatsApp del sitio, sin formato (+595…), para enlaces wa.me. */
const WA_NUMBER = site.contact.whatsapp.number.replace(/[^\d]/g, "");

/** Enlace de consulta por WhatsApp con producto y talle elegidos. */
function consultaHref(product: Product, size: string | null) {
  const detalle = `${product.name} (${product.id})${size ? ` — talle ${size}` : ""}`;
  const texto = `Hola, quiero consultar por la ${detalle}`;
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(texto)}`;
}

/** Enlace de compra: el pedido directo por WhatsApp con el talle.
 *  Mientras no exista checkout propio, este es el flujo de compra
 *  real de la tienda (pedidos por encargo, desde una unidad). */
function compraHref(product: Product, size: string | null) {
  const detalle = `${product.name} (${product.id})${size ? ` — talle ${size}` : ""}`;
  const texto = `Hola, quiero comprar la ${detalle}`;
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(texto)}`;
}

export function ProductSheet({ product }: { product: Product }) {
  const [view, setView] = useState(0);
  const [size, setSize] = useState<string | null>(null);

  const categoryLabel = categories.find((c) => c.id === product.category)?.label ?? "";
  const currentView = product.views[view];

  return (
    <main id="contenido" className="wrap flex-1 pb-20 pt-8 md:pt-12">
      {/* Volver al catálogo */}
      <nav aria-label="Navegación de la ficha">
        <Link href="/" className="u-label link-draw inline-block py-2">
          ← Volver al catálogo
        </Link>
      </nav>

      {/* Escritorio: galería a la izquierda, ficha a la derecha */}
      <div className="mt-6 grid gap-10 md:mt-10 md:grid-cols-2 md:gap-16">
        {/* GALERÍA — fotos reales del producto */}
        <div>
          {/* Vista principal */}
          <div className="relative grid aspect-[4/5] place-items-center overflow-hidden bg-packshot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentView.image}
              alt={`${product.name} — vista ${currentView.label.toLowerCase()}`}
              width={900}
              height={1125}
              className="h-auto w-full object-cover"
            />
            <span className="u-micro absolute bottom-4 right-4 border border-hairline bg-canvas px-3 py-2">
              {currentView.label}
            </span>
          </div>

          {/* Miniaturas — versión -t.webp de cada vista */}
          <div className="mt-3 grid grid-cols-3 gap-3">
            {product.views.map((v, i) => (
              <button
                key={v.label}
                type="button"
                onClick={() => setView(i)}
                aria-pressed={view === i}
                aria-label={`Ver ${v.label}`}
                className={`grid aspect-square place-items-center overflow-hidden border transition-colors ${
                  view === i ? "border-ink" : "border-hairline hover:border-muted"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={v.image.replace(/\.webp$/, "-t.webp")}
                  alt={v.label}
                  width={600}
                  height={750}
                  loading="lazy"
                  className="h-auto w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        {/* INFORMACIÓN */}
        <div className="flex flex-col">
          <p className="u-micro text-muted">
            {product.id} · {categoryLabel}
          </p>
          <h1 className="u-strong u-strong-title mt-2">{product.name}</h1>
          <p className="u-label mt-3 text-[15px] font-semibold tracking-normal">
            {product.price}
          </p>

          {/* TALLEs */}
          <div className="mt-8">
            <p className="u-strong">Talle</p>
            <div
              className="mt-3 flex flex-wrap gap-2"
              role="group"
              aria-label="Elegir talle"
            >
              {product.sizes.map((s) => {
                const active = size === s;
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSize(active ? null : s)}
                    className={`u-label min-h-11 min-w-14 border px-4 py-3 transition-colors ${
                      active
                        ? "border-ink bg-ink text-canvas"
                        : "border-hairline text-ink hover:border-ink"
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CARACTERÍSTICAS — líneas sueltas, sin viñetas */}
          <div className="mt-8 border-t border-hairline pt-6">
            <p className="u-strong">Características</p>
            <dl className="mt-4 space-y-3">
              {product.features.map((f) => (
                <div
                  key={f.label}
                  className="u-label grid grid-cols-[8.5rem_1fr] items-baseline gap-x-2"
                >
                  <dt className="break-words text-muted">{f.label}</dt>
                  <dd className="font-semibold">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* ACCIONES — Consultar + Comprar lado a lado también en
              móvil: los textos caben con el padding justo (px-2) */}
          <div className="mt-10 flex flex-row flex-wrap gap-2">
            <a
              href={consultaHref(product, size)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost min-w-0 flex-1 basis-40 px-2"
            >
              <WhatsAppIcon className="shrink-0" />
              <span className="min-w-0">Consultar por WhatsApp</span>
            </a>
            {/* Comprar: verde, acción principal. Abre el pedido directo
                por WhatsApp con producto y talle ya elegidos. */}
            <a
              href={compraHref(product, size)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-buy min-w-0 flex-1 basis-24 px-2"
            >
              Comprar
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
