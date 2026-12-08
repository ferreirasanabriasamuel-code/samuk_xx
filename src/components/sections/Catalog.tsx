"use client";

/**
 * CATÁLOGO — la cuadrícula de productos.
 *
 * Los productos salen de src/data/products.ts: edita ese archivo para
 * poner los tuyos. El filtro por categorías funciona de verdad.
 *
 * Cuando existan fichas de producto, convierte cada <article> en un
 * <Link href={`/producto/${p.id}`}> — está señalado abajo.
 */

import { useState } from "react";
import Link from "next/link";
import { categories, products, type CategoryId } from "@/data/products";

export function Catalog() {
  const [active, setActive] = useState<CategoryId | "todas">("todas");
  const filtered = active === "todas" ? products : products.filter((p) => p.category === active);
  const label = categories.find((c) => c.id === active)?.label ?? "";

  return (
    <section id="catalogo" className="wrap scroll-mt-20 py-24 md:py-36">
      {/* Título de sección centrado, estilo catálogo impreso */}
      <header className="text-center">
        {/* Ceja en acento caligráfico (Ms Madi / Brittany Signature) */}
        <p className="u-script text-[clamp(1.5rem,3vw,2rem)] leading-[1.1] text-muted">Catálogo</p>
        <h2 className="u-strong u-strong-title mt-2">Todos los modelos</h2>
      </header>

      {/* Filtros por categoría */}
      <div
        className="mt-10 flex flex-wrap items-center justify-center gap-2"
        role="group"
        aria-label="Filtrar el catálogo"
      >
        {categories.map((c) => {
          const isActive = c.id === active;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActive(c.id)}
              className={`u-label min-h-11 border px-4 py-3 transition-colors ${
                isActive
                  ? "border-ink bg-ink text-canvas"
                  : "border-hairline text-ink hover:border-ink"
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Cuadrícula: 2 columnas en móvil, 3 en escritorio */}
      <p className="sr-only" aria-live="polite">
        {label}: {filtered.length} referencias
      </p>
      <div className="mt-16 grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3 md:gap-x-16 md:gap-y-16">
        {filtered.map((p) => (
          // Cada tarjeta lleva a la ficha individual del producto.
          <article key={p.id} className="tile">
            <Link href={`/producto/${p.id}`} className="block focus-visible:outline-offset-8">
              {/* Foto real del diseño (public/img/, webp 4:5).
                  object-cover por si la foto no calza exacta en el marco. */}
              <div className="tile-media grid place-items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.image}
                  alt={`${p.name} — camiseta estampada`}
                  width={600}
                  height={750}
                  loading="lazy"
                  className="tee-photo h-auto w-full object-cover"
                />
              </div>
              <div className="pt-4 text-center">
                <p className="u-micro text-muted">
                  {p.id.toUpperCase()} · {categories.find((c) => c.id === p.category)?.label}
                </p>
                <p className="u-label mt-1.5 min-h-8">{p.name}</p>
                <p className="u-label mt-1 font-semibold">{p.price}</p>
                <p className="u-micro mt-2 text-muted">Talle {p.sizes.join(" · ")}</p>
              </div>
            </Link>
          </article>
        ))}
      </div>

      {/* Nota: cada diseño se puede estampar en el talle que quieras */}
      <p className="u-micro mt-12 text-center text-muted">
        Cada diseño también se estampa en el talle que elijas — consultanos
      </p>
    </section>
  );
}
