import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { App } from "../src/App";
import { freshGame } from "../src/domain";
import { IndexedDbRepository } from "../src/persistence";
import { createGameStore } from "../src/store";

vi.mock("../src/Scene", () => ({ Scene: () => <div aria-label="Комната" /> }));

function fileWithSave(game: unknown) {
  const file = new File(["{}"], "save.json", { type: "application/json" });
  Object.defineProperty(file, "text", {
    value: async () => JSON.stringify(game),
  });
  return file;
}

it("offers an optional next step that changes after care", async () => {
  const repo = new IndexedDbRepository(`nudge-${crypto.randomUUID()}`);
  const store = createGameStore(repo);
  render(<App store={store} />);
  const suggestion = await screen.findByRole("region", {
    name: "Идея на сейчас",
  });
  expect(suggestion.textContent).toContain("Начать с угощения");
  fireEvent.click(within(suggestion).getByRole("button"));
  await waitFor(() => expect(store.getState().game?.hasFed).toBe(true));
  expect(suggestion.textContent).toContain("Выбрать уголок");
  await repo.close();
});

it("uses time-adjusted fullness for the feed hint and availability", async () => {
  const now = Date.UTC(2026, 8, 14, 12);
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  const repo = new IndexedDbRepository(`nudge-decay-${crypto.randomUUID()}`);
  const stale = freshGame(now - 3 * 60 * 60 * 1000);
  const legacy = { ...stale, stats: { ...stale.stats, fullness: 95 } };
  vi.spyOn(repo, "load").mockResolvedValue({
    game: legacy,
    recovery: false,
  });
  const store = createGameStore(repo, () => now);
  try {
    render(<App store={store} />);
    const suggestion = await screen.findByRole("region", {
      name: "Идея на сейчас",
    });
    expect(suggestion.textContent).toContain("Начать с угощения");
    expect(
      within(suggestion).getByRole("button").hasAttribute("disabled"),
    ).toBe(false);
    expect(screen.getByLabelText("Сытость").getAttribute("value")).toBe("89");
  } finally {
    clock.mockRestore();
    await repo.close();
  }
});

it("completes care → corner → scene → album and restores it on app remount", async () => {
  const repo = new IndexedDbRepository(`ui-${crypto.randomUUID()}`);
  const store = createGameStore(repo);
  const view = render(<App store={store} />);
  fireEvent.click(
    within(
      await screen.findByRole("region", { name: "Дом питомца" }),
    ).getByRole("button", { name: /Угостить/ }),
  );
  await waitFor(() => expect(store.getState().game?.hasFed).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: /Обустроить уголок/ }));
  fireEvent.click(screen.getByRole("button", { name: /Уголок историй/ }));
  await waitFor(() => expect(store.getState().game?.corner).toBe("reading"));
  fireEvent.click(screen.getByRole("button", { name: /Вернуться к соседу/ }));
  fireEvent.click(screen.getByRole("button", { name: /Почитать вместе/ }));
  await waitFor(() =>
    expect(screen.getByTestId("coins").textContent).toBe("140"),
  );
  fireEvent.click(screen.getByRole("button", { name: /Открыть альбом/ }));
  expect(
    screen.getByRole("heading", { name: "Ещё одну страничку" }),
  ).toBeTruthy();
  view.unmount();
  const newStore = createGameStore(repo);
  render(<App store={newStore} />);
  await screen.findByRole("button", { name: /Пережить момент снова/ });
  fireEvent.click(
    screen.getByRole("button", { name: /Пережить момент снова/ }),
  );
  await waitFor(() => expect(newStore.getState().busy).toBe(false));
  expect(screen.getByTestId("coins").textContent).toBe("140");
  fireEvent.click(screen.getByRole("button", { name: /Альбом 1/ }));
  expect(
    screen.getByRole("heading", { name: "Ещё одну страничку" }),
  ).toBeTruthy();
  await repo.close();
});

it("shows an actionable failure without pretending care succeeded", async () => {
  const repo = new IndexedDbRepository(`ui-${crypto.randomUUID()}`);
  const store = createGameStore(repo);
  render(<App store={store} />);
  const home = await screen.findByRole("region", { name: "Дом питомца" });
  vi.spyOn(repo, "save").mockRejectedValueOnce(
    new DOMException("Quota exceeded", "QuotaExceededError"),
  );
  fireEvent.click(within(home).getByRole("button", { name: /Угостить/ }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Хранилище браузера заполнено",
  );
  expect(store.getState().game?.hasFed).toBe(false);
  expect(screen.getByText("Изменение не сохранено")).toBeTruthy();
  await repo.close();
});

it("keeps the draft available when finishing fails, then persists the result on retry", async () => {
  const repo = new IndexedDbRepository(`ui-workshop-${crypto.randomUUID()}`);
  const store = createGameStore(repo);
  render(<App store={store} />);
  fireEvent.click(await screen.findByRole("button", { name: "Мастерская" }));
  for (const label of [
    "Мягкая подушка",
    "Карандаши",
    "Взять чистый лист",
    "Лист",
    "Шалфей",
  ]) {
    fireEvent.click(screen.getByRole("button", { name: label }));
    await waitFor(() => expect(store.getState().busy).toBe(false));
  }
  vi.spyOn(repo, "save").mockRejectedValueOnce(
    new DOMException("Quota exceeded", "QuotaExceededError"),
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "Поставить открытку дома",
    }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Хранилище браузера заполнено",
  );
  expect(store.getState().game?.workshop.artwork).toBeNull();
  expect(store.getState().game?.workshop.draft?.color).toBe("sage");
  fireEvent.click(
    screen.getByRole("button", {
      name: "Поставить открытку дома",
    }),
  );
  await screen.findByRole("region", { name: "Готовая открытка" });
  expect(store.getState().game?.workshop.draft).toBeNull();
  expect((await repo.load(Date.now())).game.workshop.artwork?.motif).toBe(
    "leaf",
  );
  expect(screen.getByTestId("coins").textContent).toBe("120");
  await repo.close();
});

it("requires confirmation before replacing the current save with an imported file", async () => {
  const repo = new IndexedDbRepository(`ui-import-${crypto.randomUUID()}`);
  const store = createGameStore(repo);
  render(<App store={store} />);
  await screen.findByRole("region", { name: "Дом питомца" });
  const originalName = store.getState().game?.name;
  const file = fileWithSave({
    ...store.getState().game,
    name: "Из файла",
  });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const input = screen.getByTestId("import-save") as HTMLInputElement;

  fireEvent.change(input, { target: { files: [file] } });
  await waitFor(() => expect(confirm).toHaveBeenCalledOnce());
  expect(store.getState().game?.name).toBe(originalName);

  confirm.mockReturnValue(true);
  fireEvent.change(input, { target: { files: [file] } });
  await waitFor(() => expect(store.getState().game?.name).toBe("Из файла"));
  expect((await repo.load(Date.now())).game.name).toBe("Из файла");
  confirm.mockRestore();
  await repo.close();
});

it("offers file recovery when both stored records are corrupt", async () => {
  const name = `ui-double-corrupt-${crypto.randomUUID()}`;
  const repo = new IndexedDbRepository(name);
  const original = freshGame(Date.now());
  await repo.load(Date.now());
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("saves", "readwrite");
      tx.objectStore("saves").put({ broken: "current" }, "current");
      tx.objectStore("saves").put({ broken: "backup" }, "backup");
      tx.oncomplete = () => {
        open.result.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
  });

  const store = createGameStore(repo);
  render(<App store={store} />);
  expect(await screen.findByText(/Не удалось открыть ваш дом/)).toBeTruthy();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const input = screen.getByTestId("import-save") as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [fileWithSave({ ...original, name: "Спасённый дом" })] },
  });
  await waitFor(() =>
    expect(store.getState().game?.name).toBe("Спасённый дом"),
  );
  expect(confirm).toHaveBeenCalledOnce();
  expect(await repo.load(Date.now())).toMatchObject({
    game: { name: "Спасённый дом" },
    recovery: false,
  });
  confirm.mockRestore();
  await repo.close();
});

it("does not offer an import confirmation that would overwrite a future-version save", async () => {
  const name = `ui-future-save-${crypto.randomUUID()}`;
  const repo = new IndexedDbRepository(name);
  const current = freshGame(Date.now());
  await repo.load(Date.now());
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("saves", "readwrite");
      tx.objectStore("saves").put({ ...current, schemaVersion: 3 }, "current");
      tx.oncomplete = () => {
        open.result.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
  });

  const store = createGameStore(repo);
  render(<App store={store} />);
  await screen.findByText(/Не удалось открыть ваш дом/);
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.change(screen.getByTestId("import-save"), {
    target: {
      files: [fileWithSave({ ...current, name: "Не должно заменить" })],
    },
  });
  await screen.findByRole("alert");
  expect(confirm).not.toHaveBeenCalled();

  const checkDb = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  const stored = await new Promise<unknown>((resolve, reject) => {
    const request = checkDb
      .transaction("saves")
      .objectStore("saves")
      .get("current");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  checkDb.close();
  expect(stored).toMatchObject({ schemaVersion: 3 });
  confirm.mockRestore();
  await repo.close();
});

it("refuses an import from a stale tab before asking and lets the player reconfirm after a reload", async () => {
  const name = `ui-stale-import-${crypto.randomUUID()}`;
  const repo = new IndexedDbRepository(name);
  const store = createGameStore(repo);
  render(<App store={store} />);
  await screen.findByRole("region", { name: "Дом питомца" });

  // Another tab makes progress that this tab has not shown yet.
  const otherRepo = new IndexedDbRepository(name);
  const otherTab = createGameStore(otherRepo);
  await otherTab.getState().load();
  await otherTab.getState().dispatch({ type: "pet" });
  const newer = otherTab.getState().game!;

  const file = () => fileWithSave({ ...newer, name: "Из файла" });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const input = screen.getByTestId("import-save") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file()] } });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Дом изменился в другой вкладке",
  );
  expect(confirm).not.toHaveBeenCalled();
  expect((await repo.load(Date.now())).game).toEqual(newer);

  fireEvent.click(
    screen.getByRole("button", { name: "Загрузить последнее сохранение" }),
  );
  await waitFor(() => expect(store.getState().game).toEqual(newer));
  fireEvent.change(input, { target: { files: [file()] } });
  await waitFor(() => expect(store.getState().game?.name).toBe("Из файла"));
  expect(confirm).toHaveBeenCalledOnce();
  confirm.mockRestore();
  await repo.close();
  await otherRepo.close();
});

it("shows how to touch the pet until it has been petted, and a full pet declines food", async () => {
  const repo = new IndexedDbRepository(`ui-touch-${crypto.randomUUID()}`);
  const store = createGameStore(repo);
  render(<App store={store} />);
  await screen.findByRole("region", { name: "Дом питомца" });
  const hint = "Нажмите или проведите, чтобы погладить";
  expect(screen.getByText(hint)).toBeTruthy();
  await store.getState().dispatch({ type: "pet" });
  await waitFor(() => expect(screen.queryByText(hint)).toBeNull());
  await store.getState().dispatch({ type: "feed" });
  expect(store.getState().effect).toBe("feed");
  // One treat brings a new pet to 90, the limit, and it is hungry again a moment later; the second fills it up.
  await store.getState().dispatch({ type: "feed" });
  await store.getState().dispatch({ type: "feed" });
  expect(store.getState().effect).toBe("full");
  await repo.close();
});
