import i18next, { type Resource } from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import commonEn from "./en/common.json";
import commonEs from "./es/common.json";

export const LANGUAGES = ["en", "es"] as const;
export type Lang = (typeof LANGUAGES)[number];

/** The locale for Intl: numbers, money, dates and relative times. */
export const LOCALES: Record<Lang, string> = { en: "en-US", es: "es-419" };
/** The page's `lang` attribute. */
export const HTML_LANG: Record<Lang, string> = { en: "en", es: "es-419" };

export const LANGUAGE_STORAGE_KEY = "accountable.lang";

export type NamespaceFiles = { en: Record<string, unknown>; es: Record<string, unknown> };

export const i18n = i18next.createInstance();

function isLang(value: unknown): value is Lang {
  return LANGUAGES.includes(value as Lang);
}

/** The stored choice, or English. The app reads it when it starts. */
export function readStoredLanguage(): Lang {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLang(stored) ? stored : "en";
  } catch {
    return "en";
  }
}

const inTests = import.meta.env.MODE === "test";
/** In tests a missing key throws; in the end-to-end runs it's a console error. */
const strict = inTests || import.meta.env.VITE_STRICT_I18N === "1";

function applyLanguage(lang: Lang) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = HTML_LANG[lang];
}

/**
 * Starts i18n with the frame's `common` namespace and the features' own.
 * The app passes the features' files, so `shared/` never imports a feature.
 */
export function initI18n(namespaces: Record<string, NamespaceFiles>) {
  const resources: Resource = { en: { common: commonEn }, es: { common: commonEs } };
  for (const [ns, files] of Object.entries(namespaces)) {
    resources.en[ns] = files.en;
    resources.es[ns] = files.es;
  }
  if (i18n.isInitialized) {
    for (const lang of LANGUAGES) {
      for (const [ns, bundle] of Object.entries(resources[lang])) {
        i18n.addResourceBundle(lang, ns, bundle, true, true);
      }
    }
    return i18n;
  }
  i18n.use(initReactI18next);
  void i18n.init({
    resources,
    lng: readStoredLanguage(),
    supportedLngs: [...LANGUAGES],
    fallbackLng: false,
    ns: Object.keys(resources.en),
    defaultNS: "common",
    interpolation: { escapeValue: false },
    initAsync: false,
    saveMissing: strict,
    missingKeyHandler: (lngs, ns, key) => {
      const message = `Missing translation: ${ns}:${key} (${[lngs].flat().join(", ")})`;
      if (inTests) throw new Error(message);
      console.error(message);
    },
  });
  applyLanguage(currentLanguage());
  i18n.on("languageChanged", (lng) => {
    if (!isLang(lng)) return;
    applyLanguage(lng);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lng);
    } catch {
      // Storage can be switched off; the choice then lasts until a refresh.
    }
  });
  return i18n;
}

export function currentLanguage(): Lang {
  const lang = i18n.resolvedLanguage ?? i18n.language;
  return isLang(lang) ? lang : "en";
}

export function setLanguage(lang: Lang) {
  return i18n.changeLanguage(lang);
}

/** The current language, re-rendering when it changes. */
export function useLanguage(): Lang {
  const { i18n: instance } = useTranslation();
  const lang = instance.resolvedLanguage ?? instance.language;
  return isLang(lang) ? lang : "en";
}
