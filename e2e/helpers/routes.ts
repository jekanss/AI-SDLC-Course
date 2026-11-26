/** Every screen, with the title its h1 has in each language. */
export const SCREENS = [
  { path: "/", en: "Dashboard", es: "Panel" },
  { path: "/pipeline", en: "Pipeline", es: "Pipeline" },
  { path: "/organizations", en: "Organizations", es: "Organizaciones" },
  { path: "/contacts", en: "Contacts", es: "Contactos" },
  { path: "/deals", en: "Deals", es: "Negocios" },
] as const;

/** Waits until the screen's data is on screen. */
export const READY = 'main[data-ready="true"]';
