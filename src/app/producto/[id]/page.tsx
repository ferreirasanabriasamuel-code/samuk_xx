/**
 * RUTA DE FICHA — /producto/[id]
 *
 * Se genera estáticamente para cada producto con generateStaticParams
 * (compatible con el export estático a GitHub Pages):
 *   /producto/001 … /producto/008
 *
 * La página de servidor resuelve el producto y le pasa los datos al
 * componente interactivo (galería, talles, botones), que vive en
 * src/components/product/ProductSheet.tsx.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { products } from "@/data/products";
import { site } from "@/config/site";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { ProductSheet } from "@/components/product/ProductSheet";

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = products.find((p) => p.id === id);
  return {
    title: product ? `${product.name} — ${site.brandName}` : site.brandName,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = products.find((p) => p.id === id);
  if (!product) notFound();

  return (
    <>
      {/* Enlace de salto: lo primero en el orden de tabulación */}
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      <Header />

      <ProductSheet product={product} />

      <Footer />

      {/* Chat directo por WhatsApp, flotante — visible también en la ficha */}
      <WhatsAppButton />
    </>
  );
}
