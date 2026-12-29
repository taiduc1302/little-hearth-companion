/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CATALOGUES,
  LANGUAGE_KEY,
  translate,
  type Lang,
  type Message,
  type MessageKey,
} from "../src/i18n";

const langs = Object.keys(CATALOGUES) as Lang[];
const keys = Object.keys(CATALOGUES.ru) as MessageKey[];
const cyrillic = /[\u0400-\u04FF]/;
// Every parameter any message takes, with values that are easy to find again.
const params = {
  count: 7,
  level: 8,
  xp: 9,
  name: "Pip",
  date: "D-1",
  corner: "C-1",
  motif: "M-1",
  color: "K-1",
  seat: "S-1",
  tool: "T-1",
};
const show = (lang: Lang, key: MessageKey) =>
  translate(lang, { key, params } as unknown as Message);
const used = (text: string) =>
  Object.values(params).filter((value) => text.includes(String(value)));

describe("message catalogues", () => {
  it.each(langs)("%s has exactly the source keys, all filled in", (lang) => {
    expect(Object.keys(CATALOGUES[lang]).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(typeof CATALOGUES[lang][key], key).toBe(typeof CATALOGUES.ru[key]);
      expect(show(lang, key).trim(), key).not.toBe("");
    }
  });

  it("uses the same parameters in every language", () => {
    for (const key of keys)
      for (const lang of langs)
        expect(used(show(lang, key)), `${lang} ${key}`).toEqual(
          used(show("ru", key)),
        );
  });

  it("leaves no text untranslated", () => {
    // "Album" is the everyday word in both languages.
    const shared = new Set<MessageKey>(["tabs.album"]);
    for (const key of keys) {
      const [en, vietnamese] = [show("en", key), show("vi", key)];
      expect(cyrillic.test(en + vietnamese), key).toBe(false);
      if (!shared.has(key)) expect(en, key).not.toBe(vietnamese);
    }
  });

  it("keeps visible text out of the source code", () => {
    const sources = import.meta.glob<string>("../src/**/*.{ts,tsx}", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    expect(Object.keys(sources).length).toBeGreaterThan(8);
    for (const [path, text] of Object.entries(sources)) {
      if (path.endsWith("/i18n/ru.ts") || path.endsWith("/i18n/types.ts"))
        continue;
      // The pet's starting name is player data, not interface text.
      expect(cyrillic.test(text.replace('name = "Мох"', "")), path).toBe(false);
    }
  });

  it("stores Vietnamese as single composed letters", () => {
    for (const key of keys) {
      const text = show("vi", key);
      expect(text, key).toBe(text.normalize("NFC"));
    }
  });

  it("follows the plural rules of the language", () => {
    const coins = (lang: Lang, count: number) =>
      translate(lang, { key: "wallet.unit", params: { count } });
    expect([1, 2, 5, 21, 120].map((n) => coins("ru", n))).toEqual([
      "монета",
      "монеты",
      "монет",
      "монета",
      "монет",
    ]);
    expect([1, 2].map((n) => coins("en", n))).toEqual(["coin", "coins"]);
  });
});

describe("language preference", () => {
  afterEach(() => vi.unstubAllGlobals());
  async function fresh() {
    vi.resetModules();
    return (await import("../src/i18n")).languageStore;
  }

  it("starts in the language of the browser and remembers an explicit choice", async () => {
    const first = await fresh();
    expect(first.getState().lang).toBe("en");
    first.getState().setLang("vi");
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe("vi");
    expect((await fresh()).getState().lang).toBe("vi");
  });

  it("ignores a value it does not know", async () => {
    localStorage.setItem(LANGUAGE_KEY, "toString");
    expect((await fresh()).getState().lang).toBe("en");
  });

  it("still switches when browser storage is blocked", async () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    const store = await fresh();
    expect(store.getState().lang).toBe("en");
    store.getState().setLang("vi");
    expect(store.getState().lang).toBe("vi");
  });
});
