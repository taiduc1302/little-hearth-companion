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
/** Until the first visit followed the browser, every game began in Russian. */
const OLD_SAVE_LANGUAGE: Lang = "ru";
/** A device preference. It is never part of a game save or an exported file. */
export const LANGUAGE_KEY = "little-hearth-language";

const isLang = (value: unknown): value is Lang =>
  typeof value === "string" && Object.hasOwn(LANGUAGES, value);

/** The first language of the browser that the game speaks, else English. */
function browserLanguage(): Lang {
  for (const tag of navigator.languages) {
    const lang = tag.toLowerCase().split("-")[0];
    if (isLang(lang)) return lang;
  }
  return "en";
}

function storedLanguage(): Lang | undefined {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY);
    return isLang(value) ? value : undefined;
  } catch {
    // Storage can be blocked; every visit then follows the browser.
    return browserLanguage();
  }
}

export function translate(lang: Lang, message: Message): string {
  const entry = CATALOGUES[lang][message.key] as
    string | ((params: Message["params"]) => string);
  return typeof entry === "string" ? entry : entry(message.params);
}

const stored = storedLanguage();
export const languageStore = createStore<{
  lang: Lang;
  /** False until a choice, a new game or an old save has settled it. */
  settled: boolean;
  setLang: (lang: Lang) => void;
}>((set) => ({
  lang: stored ?? browserLanguage(),
  settled: stored !== undefined,
  setLang: (lang) => {
    set({ lang, settled: true });
    try {
      localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // The choice still applies until the page is closed.
    }
  },
}));

/** Names the pet of a new game and keeps the language that game begins in. */
export function nameNewPet(): string {
  const { lang, setLang } = languageStore.getState();
  setLang(lang);
  return translate(lang, { key: "pet.name" });
}

/** Call once a save is open: an older one keeps the language it was played in. */
export function settleLanguage(): void {
  const { settled, setLang } = languageStore.getState();
  // Another tab may have begun the game a moment ago, so look again.
  if (!settled) setLang(storedLanguage() ?? OLD_SAVE_LANGUAGE);
}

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
