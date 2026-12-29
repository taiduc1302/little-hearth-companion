/// <reference types="vite/client" />
import { afterEach, expect, it, vi } from "vitest";
import page from "../index.html?raw";
import { CATALOGUES, LANGUAGE_KEY } from "../src/i18n";
import { IndexedDbRepository } from "../src/persistence";
import oldSave from "./fixtures/save-from-0.2-main.json";

afterEach(() => vi.unstubAllGlobals());

/** Loads the page anew, in a browser that asks for these languages. */
async function visit(home: string, languages: string[]) {
  vi.stubGlobal("navigator", { languages, language: languages[0] });
  vi.resetModules();
  const { languageStore } = await import("../src/i18n");
  const { createGameStore } = await import("../src/store");
  const persistence = await import("../src/persistence");
  const repo = new persistence.IndexedDbRepository(home);
  const store = createGameStore(repo);
  const opening = languageStore.getState().lang;
  await store.getState().load();
  await repo.close();
  const { game, error } = store.getState();
  expect(error).toBeUndefined();
  return { opening, lang: languageStore.getState().lang, game: game! };
}
const unique = () => `visit-${crypto.randomUUID()}`;
async function homeWithOldSave() {
  const home = unique();
  const repo = new IndexedDbRepository(home);
  await repo.load(Date.now());
  const { parseGame } = await import("../src/domain");
  await repo.importSave(
    parseGame(oldSave.current),
    await repo.getImportSnapshot(),
  );
  const { game } = await repo.load(Date.now());
  await repo.close();
  return { home, game };
}

it.each([
  [["en-US", "en"], "en", "Moss"],
  [["ru-RU", "ru", "en"], "ru", "Мох"],
  [["vi-VN"], "vi", "Rêu"],
  [["VI"], "vi", "Rêu"],
  [["de-DE", "ru", "en"], "ru", "Мох"],
  [["ko-KR", "ja"], "en", "Moss"],
  [[], "en", "Moss"],
])("begins a new game for a browser in %j", async (languages, lang, name) => {
  const seen = await visit(unique(), languages);
  expect(seen).toMatchObject({ opening: lang, lang, game: { name } });
  expect(JSON.stringify(seen.game)).not.toContain("lang");
});

it("keeps a new game in its language when the browser changes later", async () => {
  const home = unique();
  const first = await visit(home, ["vi"]);
  const second = await visit(home, ["en"]);
  expect(second.lang).toBe("vi");
  expect(second.game).toMatchObject({
    name: "Rêu",
    revision: first.game.revision,
  });
});

it("leaves an older game in Russian, with its pet's name, until the player chooses", async () => {
  const { home, game } = await homeWithOldSave();
  const back = await visit(home, ["en-US"]);
  expect(back.lang).toBe("ru");
  expect({ ...back.game, lastSeen: 0 }).toEqual({ ...game, lastSeen: 0 });

  localStorage.setItem(LANGUAGE_KEY, "vi");
  expect((await visit(home, ["en-US"])).lang).toBe("vi");
});

it("follows the browser when the choice cannot be stored", async () => {
  const blocked = () => {
    throw new DOMException("Blocked", "SecurityError");
  };
  const home = unique();
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  const first = await visit(home, ["en"]);
  expect([first.lang, first.game.name]).toEqual(["en", "Moss"]);
  const again = await visit(home, ["en"]);
  expect([again.lang, again.game.name]).toEqual(["en", "Moss"]);
});

it("shows the fallback language before the game itself has loaded", () => {
  expect(page).toContain('<html lang="en">');
  expect(page).toContain(`<title>${CATALOGUES.en["app.title"]}</title>`);
  expect(page).not.toMatch(/[\u0400-\u04FF]/);
});
