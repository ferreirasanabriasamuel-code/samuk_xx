# Identidades de marca

## Identidad activa temporal: Ambere

Mientras la marca principal se mantiene reservada, la tienda utiliza Ambere como identidad provisional.

- Configuración activa: `src/config/site.ts`
- Componente visual: `src/components/ui/AmbereLogo.tsx`
- Logotipo para tema claro (con sombra): `public/brand/ambere-light.svg`
- Logotipo para tema oscuro (sin sombra): `public/brand/ambere-dark.svg`

El componente cambia de archivo según la clase `.dark` del tema de la aplicación.

## Identidad histórica: Flive Design

Flive Design no se elimina. Su configuración y el generador anterior quedan apartados para poder reactivarlos en el futuro.

- Configuración archivada: `src/config/brands/flive-design.ts`
- Generador de presentación archivado: `src/lib/customizer/brands/flive-presentation.ts`
- El componente `src/components/ui/Logo.tsx` se conserva separado del componente de Ambere.

Para volver a Flive Design en el futuro, se deberá restaurar su configuración y sus componentes visuales desde estos archivos, sin reconstruir la identidad desde cero.
