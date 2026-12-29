import type { ru } from "./ru";

/** Languages by their own names, in the order the settings show them. */
export const LANGUAGES = {
  ru: "Русский",
  en: "English",
  vi: "Tiếng Việt",
} as const;
export type Lang = keyof typeof LANGUAGES;

type Source = typeof ru;
export type MessageKey = keyof Source;
type Entry<K extends MessageKey> = Source[K] extends (params: infer P) => string
  ? (params: P) => string
  : string;
export type Catalogue = { readonly [K in MessageKey]: Entry<K> };

export type Args<K extends MessageKey> = Source[K] extends (
  params: infer P,
) => string
  ? [params: P]
  : [];

/** Text the game wants to show, kept language-neutral until it is rendered. */
export type Message = {
  [K in MessageKey]: Args<K> extends [infer P]
    ? { key: K; params: P }
    : { key: K; params?: undefined };
}[MessageKey];
