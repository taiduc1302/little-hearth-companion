import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { parseGame, type Game } from "../src/domain";
import { languageStore, type Lang } from "../src/i18n";
import { IndexedDbRepository } from "../src/persistence";
import { createGameStore } from "../src/store";
import oldSave from "./fixtures/save-from-0.2-main.json";

/**
 * Saves, languages and the living character were built apart. These tests use
 * them at once, with the real scene; only the drawing library is replaced.
 */
const pixi = vi.hoisted(() => ({
  started: 0,
  destroyed: 0,
  broken: false,
  pictures: [] as string[],
  ticks: new Set<(ticker: { deltaMS: number }) => void>(),
}));
vi.mock("pixi.js", () => {
  // Every property is a function that returns the same thing again.
  const drawing: object = new Proxy(function () {}, {
    get: (_, key) => (key === "then" ? undefined : drawing),
    apply: () => drawing,
    construct: () => drawing,
    set: () => true,
  });
  class Application {
    canvas = document.createElement("canvas");
    stage = drawing;
    ticker = {
      add: (tick: (ticker: { deltaMS: number }) => void) =>
        pixi.ticks.add(tick),
      remove: (tick: (ticker: { deltaMS: number }) => void) =>
        pixi.ticks.delete(tick),
    };
    async init() {
      pixi.started++;
      if (pixi.broken) throw new Error("No WebGL");
    }
    destroy() {
      pixi.destroyed++;
    }
    start() {}
    stop() {}
  }
  return {
    Application,
    Assets: {
      load: async (what: string | { src: string }) => {
        pixi.pictures.push(typeof what === "string" ? what : what.src);
        return {};
      },
    },
    Container: drawing,
    Graphics: drawing,
    Matrix: drawing,
    Sprite: drawing,
  };
});
beforeEach(() => {
  pixi.started = pixi.destroyed = 0;
  pixi.broken = false;
  pixi.pictures.length = 0;
  pixi.ticks.clear();
});

const LANGS: Lang[] = ["ru", "en", "vi"];
const unique = () => `together-${crypto.randomUUID()}`;
const play = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++)
    for (const tick of pixi.ticks) tick({ deltaMS: 1000 / 60 });
};
const sceneIsLive = () => waitFor(() => expect(pixi.ticks.size).toBe(1));
const without = ({ revision: _revision, ...game }: Game) => game;
const languageButton = (name: string) => screen.getByRole("button", { name });
const openTab = (index: number) =>
  fireEvent.click(document.querySelectorAll(".tabs button")[index]);

async function records(name: string, put: Record<string, unknown> = {}) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("saves");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const tx = db.transaction("saves", "readwrite");
  const saves = tx.objectStore("saves");
  for (const [key, value] of Object.entries(put)) saves.put(value, key);
  const current = saves.get("current");
  const backup = saves.get("backup");
  await new Promise((resolve) => (tx.oncomplete = resolve));
  db.close();
  return { current: current.result, backup: backup.result };
}
const fileWith = (text: string) => {
  const file = new File(["{}"], "save.json", { type: "application/json" });
  Object.defineProperty(file, "text", { value: async () => text });
  return file;
};

it.each(LANGS)(
  "opens a save left by the version on main and carries on with it in %s",
  async (lang) => {
    languageStore.getState().setLang(lang);
    const name = unique();
    await records(name, oldSave);
    const repo = new IndexedDbRepository(name);
    const store = createGameStore(repo);
    render(<App store={store} />);
    expect((await screen.findByTestId("coins")).textContent).toBe("140");
    await sceneIsLive();
    // Opening alone changes nothing that is stored.
    expect(store.getState().game).toEqual(oldSave.current);
    expect(await records(name)).toEqual(oldSave);
    expect(screen.getByText("Мой Pip")).toBeTruthy();
    openTab(2);
    expect(document.querySelectorAll(".memory")).toHaveLength(1);

    // The postcard that was begun in the old version is finished in this one.
    for (const command of [
      { type: "color", value: "sage" },
      { type: "finish" },
    ] as const) {
      await store.getState().dispatch(command);
      expect(store.getState().error).toBeUndefined();
      play(3);
    }
    const { current, backup } = await records(name);
    expect(current).toMatchObject({
      schemaVersion: 2,
      revision: oldSave.current.revision + 2,
      name: "Мой Pip",
      scarf: true,
      coins: 140,
      xp: 20,
      memories: oldSave.current.memories,
      habits: oldSave.current.habits,
      workshop: { draft: null, artwork: { motif: "leaf", color: "sage" } },
    });
    expect(parseGame(backup).revision).toBe(oldSave.current.revision + 1);
    await repo.close();
  },
);

it("changes language in the middle of play without restarting the room or losing unsaved work", async () => {
  const name = unique();
  await records(name, oldSave);
  const repo = new IndexedDbRepository(name);
  const store = createGameStore(repo);
  render(<App store={store} />);
  await screen.findByTestId("coins");
  await sceneIsLive();
  openTab(0);
  await store.getState().dispatch({ type: "story", value: "reading" });
  play(1); // on the way to the book
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  const nameField = screen.getByDisplayValue("Мой Pip");
  fireEvent.change(nameField, { target: { value: "Недописанное" } });

  // A save is still being written while the language changes.
  let finishSaving!: () => void;
  const written = new Promise<void>((resolve) => (finishSaving = resolve));
  const save = repo.save.bind(repo);
  vi.spyOn(repo, "save").mockImplementationOnce(async (...args) => {
    await written;
    return save(...args);
  });
  const washing = store.getState().dispatch({ type: "wash" });
  await waitFor(() => expect(store.getState().busy).toBe(true));
  fireEvent.click(languageButton("Tiếng Việt"));
  expect(screen.getByText("Đang lưu…")).toBeTruthy();
  finishSaving();
  await washing;
  expect(
    await screen.findAllByText("Chân đã sạch, lại có thể khám phá ngôi nhà."),
  ).toHaveLength(2);

  fireEvent.click(languageButton("English"));
  expect(screen.getByText("✓ Saved on this device")).toBeTruthy();
  expect(screen.getByTestId("room-scene").getAttribute("aria-label")).toBe(
    "Мой Pip's room. A corner with a book and a lamp.",
  );
  expect((nameField as HTMLInputElement).value).toBe("Недописанное");
  expect(store.getState().game?.workshop.draft?.motif).toBe("leaf");
  play(12);
  expect(pixi).toMatchObject({ started: 1, destroyed: 0 });
  expect((await records(name)).current).toEqual(store.getState().game);
  await repo.close();
});

it("moves a game to another home through a file, whatever the two languages are", async () => {
  const name = unique();
  await records(name, oldSave);
  const repo = new IndexedDbRepository(name);
  const first = render(<App store={createGameStore(repo)} />);
  await screen.findByTestId("coins");
  let exported: Blob | undefined;
  const createUrl = vi.fn((blob: Blob) => {
    exported = blob;
    return "blob:save";
  });
  Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: () => {} });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  fireEvent.click(
    screen.getByRole("button", { name: /Скачать копию сохранения/ }),
  );
  expect(click).toHaveBeenCalledOnce();
  const text = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(exported!);
  });
  first.unmount();
  await repo.close();

  languageStore.getState().setLang("vi");
  const otherName = unique();
  const other = new IndexedDbRepository(otherName);
  const store = createGameStore(other);
  render(<App store={store} />);
  await screen.findByTestId("coins");
  await sceneIsLive();
  await store.getState().dispatch({ type: "feed" });
  play(0.5); // still eating when the other game arrives
  const replaced = store.getState().game!;
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.change(screen.getByTestId("import-save"), {
    target: { files: [fileWith(text)] },
  });
  await waitFor(() => expect(store.getState().game?.name).toBe("Мой Pip"));
  expect(confirm.mock.calls[0][0]).toContain("Nạp bản lưu này");
  play(12);
  expect(without(store.getState().game!)).toEqual(
    without(parseGame(oldSave.current)),
  );
  expect(languageStore.getState().lang).toBe("vi");
  expect(await records(otherName)).toEqual({
    current: store.getState().game,
    backup: replaced,
  });
  await other.close();
});

it("keeps the progress of the other tab, in the language of this one", async () => {
  const name = unique();
  await records(name, oldSave);
  const repo = new IndexedDbRepository(name);
  const store = createGameStore(repo);
  render(<App store={store} />);
  await screen.findByTestId("coins");
  await sceneIsLive();
  const otherRepo = new IndexedDbRepository(name);
  const otherTab = createGameStore(otherRepo);
  await otherTab.getState().load();
  await otherTab.getState().dispatch({ type: "corner", value: "meadow" });
  await otherTab.getState().dispatch({ type: "pet" });
  const newer = otherTab.getState().game!;

  await store.getState().dispatch({ type: "wash" });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Дом изменился в другой вкладке",
  );
  // On a small screen the notice is far above the buttons, so they say it too.
  const besideButtons = () =>
    document.querySelector(".home-card .feedback")!.textContent;
  expect(besideButtons()).toContain("Дом изменился в другой вкладке");
  openTab(3);
  expect(document.querySelector(".workshop-feedback")!.textContent).toBe(
    besideButtons(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  fireEvent.click(languageButton("English"));
  expect(screen.getByRole("alert").textContent).toContain(
    "Your home changed in another tab. Load the latest save.",
  );
  fireEvent.click(languageButton("Load the latest save"));
  await waitFor(() => expect(store.getState().game).toEqual(newer));
  play(12); // the pet walks to the corner chosen in the other tab
  expect((await records(name)).current).toEqual(newer);
  await store.getState().dispatch({ type: "wash" });
  expect(store.getState()).toMatchObject({
    error: undefined,
    game: { corner: "meadow", hasPetted: true, revision: newer.revision + 1 },
  });
  await repo.close();
  await otherRepo.close();
});

it.each(["feed", "rest", "story"] as const)(
  "comes back whole after a reload in the middle of the %s animation",
  async (type) => {
    const name = unique();
    await records(name, oldSave);
    const repo = new IndexedDbRepository(name);
    const store = createGameStore(repo);
    const page = render(<App store={store} />);
    await screen.findByTestId("coins");
    await sceneIsLive();
    await store
      .getState()
      .dispatch(type === "story" ? { type, value: "reading" } : { type });
    play(0.4);
    const saved = store.getState().game!;
    page.unmount();
    expect(pixi).toMatchObject({ started: 1, destroyed: 1 });
    expect(pixi.ticks.size).toBe(0);
    await repo.close();

    const reopened = new IndexedDbRepository(name);
    const next = createGameStore(reopened);
    const save = vi.spyOn(reopened, "save");
    render(<App store={next} />);
    await screen.findByTestId("coins");
    await sceneIsLive();
    play(30);
    // The action is neither lost nor done a second time.
    expect(next.getState().game).toEqual(saved);
    expect(save).not.toHaveBeenCalled();
    expect((await records(name)).current).toEqual(saved);
    await reopened.close();
  },
);

it.each([false, true])(
  "finds its pictures in any folder of a site (simplified view: %s)",
  async (broken) => {
    pixi.broken = broken;
    const name = unique();
    await records(name, oldSave);
    const repo = new IndexedDbRepository(name);
    render(<App store={createGameStore(repo)} />);
    await screen.findByTestId("coins");
    if (broken) await screen.findByText(/Упрощённый вид/);
    else await sceneIsLive();
    openTab(2);
    const shown = [...document.images].map((img) => img.getAttribute("src")!);
    const folder = "https://example.org/some/folder/";
    for (const address of [...pixi.pictures, ...shown].map(
      (src) => new URL(src, folder).href,
    ))
      expect(address.startsWith("data:") || address.startsWith(folder)).toBe(
        true,
      );
    expect(shown).toHaveLength(broken ? 4 : 2);
    await repo.close();
  },
);
