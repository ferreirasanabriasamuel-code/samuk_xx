import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { Hero } from "@/components/sections/Hero";
import { Marquee } from "@/components/sections/Marquee";
import { Catalog } from "@/components/sections/Catalog";
import { Customization } from "@/components/sections/Customization";
import { Manifesto } from "@/components/sections/Manifesto";
import { Contact } from "@/components/sections/Contact";

export default function Home() {
  return (
    <>
      {/* Enlace de salto: lo primero en el orden de tabulación */}
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      <Header />

      <main id="contenido" className="flex-1">
        <Hero />
        <Marquee />
        <Catalog />
        <Customization />
        <Manifesto />
        <Contact />
      </main>

      <Footer />

      {/* Chat directo por WhatsApp, flotante en la esquina inferior derecha */}
      <WhatsAppButton />
    </>
  );
}
