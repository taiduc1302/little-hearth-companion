import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { en } from "./en";
import { ru } from "./ru";
import {
  LANGUAGES,
  type Args,
  type Catalogue,
  type Lang,
  type Message,
  type MessageKey,
} from "./types";
import { vi } from "./vi";

export { LANGUAGES };
export type { Lang, Message, MessageKey };

export const CATALOGUES: Record<Lang, Catalogue> = { ru, en, vi };
export const DEFAULT_LANGUAGE: Lang = "ru";
/** A device preference. It is never part of a game save or an exported file. */
export const LANGUAGE_KEY = "little-hearth-language";

const isLang = (value: unknown): value is Lang =>
  typeof value === "string" && Object.hasOwn(LANGUAGES, value);

function storedLanguage(): Lang {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY);
    return isLang(value) ? value : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE; // Storage can be blocked; the game still works.
  }
}

export function translate(lang: Lang, message: Message): string {
  const entry = CATALOGUES[lang][message.key] as
    string | ((params: Message["params"]) => string);
  return typeof entry === "string" ? entry : entry(message.params);
}

export const languageStore = createStore<{
  lang: Lang;
  setLang: (lang: Lang) => void;
}>((set) => ({
  lang: storedLanguage(),
  setLang: (lang) => {
    set({ lang });
    try {
      localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // The choice still applies until the page is closed.
    }
  },
}));

const DATE_LOCALE: Record<Lang, string> = { ru: "ru", en: "en-CA", vi: "vi" };

export function useLanguage() {
  const { lang, setLang } = useStore(languageStore);
  return {
    lang,
    setLang,
    t: <K extends MessageKey>(key: K, ...[params]: Args<K>) =>
      translate(lang, { key, params } as Message),
    say: (message: Message) => translate(lang, message),
    date: (at: number, options?: Intl.DateTimeFormatOptions) =>
      new Date(at).toLocaleDateString(DATE_LOCALE[lang], options),
  };
}
