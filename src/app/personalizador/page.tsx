import type { Metadata } from "next";
import { CustomizerPage } from "@/components/customizer/CustomizerPage";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: `${site.brandName} Custom Studio — Personalizá tu camiseta`,
  description:
    "Diseñá tu camiseta FERREIRA: elegí modelo, talle y color, subí tus PNG y colocálos en el frente, la espalda o las mangas con vista 3D en tiempo real.",
};

/**
 * FERREIRA CUSTOM STUDIO — el apartado del personalizador.
 * Todo el apartado es cliente (WebGL + IndexedDB): compatible con el
 * export estático de la tienda (output: "export").
 */
export default function PersonalizadorPage() {
  return <CustomizerPage />;
}
