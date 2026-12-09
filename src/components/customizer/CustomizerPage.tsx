"use client";

/**
 * Puerta del apartado al cliente: el visor WebGL solo puede montar en el
 * navegador, así que el layout entra con dynamic ssr:false. El resto de la
 * identidad (tokens, tipografías, tema) es parte del bundle normal.
 */

import dynamic from "next/dynamic";

const CustomizerLayout = dynamic(
  () => import("@/components/customizer/CustomizerLayout"),
  {
    ssr: false,
    loading: () => (
      <div className="wrap flex min-h-screen items-center justify-center">
        <p className="u-label animate-pulse text-muted">Abriendo el estudio…</p>
      </div>
    ),
  },
);

export function CustomizerPage(): React.JSX.Element {
  return <CustomizerLayout />;
}
