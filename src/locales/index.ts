import { en } from "./en";
import { zhHans } from "./zh-Hans";

/** Every language has exactly the shape of the English strings. */
export type Strings = typeof en;

declare global {
  interface Window {
    /** Set by the app before any script runs (src-tauri `locale`); absent in tests. */
    __USAGEOS_LANG__?: string;
  }
}

const translations: Record<string, Strings> = { en, "zh-Hans": zhHans };
const requested = typeof window === "undefined" ? undefined : window.__USAGEOS_LANG__;

/** The app's language: the Mac's, when there is a translation for it, else English. */
export const language =
  requested && Object.prototype.hasOwnProperty.call(translations, requested) ? requested : "en";

/** All user-facing text, in the app's language. */
export const strings: Strings = translations[language];

/** For date formatting. English keeps following the Mac's region settings. */
export const dateLocale = language === "en" ? undefined : language;
