import { describe, expect, it, vi } from "vitest";
import { applyCommand, freshGame } from "../src/domain";
import {
  IndexedDbRepository,
  parseSaveJson,
  SaveConflict,
} from "../src/persistence";
import { createGameStore } from "../src/store";

const NOW = Date.UTC(2026, 8, 14, 12);
const unique = () => `test-${crypto.randomUUID()}`;
async function replace(name: string, key: string, value: unknown) {
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onsuccess = () => {
      const tx = open.result.transaction("saves", "readwrite");
      tx.objectStore("saves").put(value, key);
      tx.oncomplete = () => {
        open.result.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}
async function read(name: string, key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("saves", "readonly");
      const request = tx.objectStore("saves").get(key);
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
describe("IndexedDB persistence and transactional store", () => {
  it("restores the complete state from a new repository and never duplicates a reward", async () => {
    const name = unique();
    const first = new IndexedDbRepository(name);
    const store = createGameStore(first, () => NOW);
    await store.getState().load();
    await store.getState().dispatch({ type: "feed" });
    await store.getState().dispatch({ type: "corner", value: "reading" });
    await store.getState().dispatch({ type: "story", value: "reading" });
    const saved = store.getState().game;
    await first.close();
    const second = new IndexedDbRepository(name);
    const reopened = createGameStore(second, () => NOW);
    await reopened.getState().load();
    expect(reopened.getState().game).toEqual(saved);
    await reopened.getState().dispatch({ type: "story", value: "reading" });
    expect(reopened.getState().game?.coins).toBe(140);
    expect(reopened.getState().game?.memories).toHaveLength(1);
    await second.close();
  });
  it("rejects stale writes from another tab rather than losing progress", async () => {
    const name = unique();
    const a = new IndexedDbRepository(name);
    const b = new IndexedDbRepository(name);
    const [one, two] = await Promise.all([a.load(NOW), b.load(NOW)]);
    await a.save(
      applyCommand(one.game, { type: "feed" }, NOW).game,
      one.game.revision,
    );
    await expect(
      b.save(
        applyCommand(two.game, { type: "pet" }, NOW).game,
        two.game.revision,
      ),
    ).rejects.toBeInstanceOf(SaveConflict);
    expect((await b.load(NOW)).game.hasFed).toBe(true);
    await a.close();
    await b.close();
  });
  it("preserves old state and suppresses success on a storage write failure", async () => {
    const repo = new IndexedDbRepository(unique());
    const store = createGameStore(repo, () => NOW);
    await store.getState().load();
    const before = structuredClone(store.getState().game);
    vi.spyOn(repo, "save").mockRejectedValueOnce(
      new DOMException("Quota exceeded", "QuotaExceededError"),
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await store.getState().dispatch({ type: "feed" });
    expect(store.getState().game).toEqual(before);
    expect(store.getState().error).toEqual({ key: "error.quota" });
    expect(log).toHaveBeenCalledOnce();
    expect((await repo.load(NOW)).game).toEqual(before);
    await repo.close();
  });
  it("blocks duplicate in-flight commands", async () => {
    const repo = new IndexedDbRepository(unique());
    const store = createGameStore(repo, () => NOW);
    await store.getState().load();
    await Promise.all([
      store.getState().dispatch({ type: "pet" }),
      store.getState().dispatch({ type: "pet" }),
    ]);
    expect(store.getState().game?.revision).toBe(1);
    await repo.close();
  });
  it("offers backup recovery without silently overwriting corruption", async () => {
    const name = unique();
    const repo = new IndexedDbRepository(name);
    const { game } = await repo.load(NOW);
    await repo.save(applyCommand(game, { type: "feed" }, NOW).game, 0);
    await replace(name, "current", { broken: true });
    const loaded = await repo.load(NOW);
    expect(loaded.recovery).toBe(true);
    expect(loaded.game).toEqual(game);
    const store = createGameStore(repo, () => NOW);
    await store.getState().load();
    await store.getState().dispatch({ type: "pet" });
    expect(store.getState().game?.revision).toBe(0);
    await store.getState().recover();
    expect(store.getState().recovery).toBe(false);
    expect((await repo.load(NOW)).recovery).toBe(false);
    await repo.close();
  });
  it("never overwrites a save from a newer app version with an old backup", async () => {
    const name = unique();
    const repo = new IndexedDbRepository(name);
    const { game } = await repo.load(NOW);
    await repo.save(applyCommand(game, { type: "pet" }, NOW).game, 0);
    await replace(name, "current", { ...game, schemaVersion: 3 });
    await expect(repo.load(NOW)).rejects.toThrow("error.newerSave");
    await expect(repo.recover(0)).rejects.toThrow("error.newerSave");
    await expect(
      repo.importSave(game, {
        current: { kind: "valid", revision: game.revision },
        backup: { kind: "valid", revision: game.revision },
      }),
    ).rejects.toThrow("error.newerSave");
    await expect(repo.load(NOW)).rejects.toThrow("error.newerSave");
    await repo.close();
  });
  it("rejects corruption without a valid backup instead of creating a new pet", async () => {
    const name = unique();
    const repo = new IndexedDbRepository(name);
    await repo.load(NOW);
    await replace(name, "current", { invalid: true });
    await expect(repo.load(NOW)).rejects.toThrow();
    await repo.close();
  });
});

it("migrates legacy storage and commits format 2 without losing progress", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const { game } = await repo.load(NOW);
  const fed = applyCommand(game, { type: "feed" }, NOW).game;
  const { workshop: _workshop, ...old } = fed;
  await replace(name, "current", { ...old, schemaVersion: 1 });
  const migrated = await repo.load(NOW);
  expect(migrated.game.schemaVersion).toBe(2);
  expect(migrated.game.hasFed).toBe(true);
  const saved = await repo.save(
    applyCommand(migrated.game, { type: "seat", value: "stool" }, NOW).game,
    0,
  );
  expect(saved.revision).toBe(1);
  expect(saved.hasFed).toBe(true);
  expect((await repo.load(NOW)).game.workshop.seat).toBe("stool");
  await repo.close();
});

it("validates imported JSON and refuses saves from a future schema", async () => {
  const game = freshGame(NOW);
  expect(parseSaveJson(JSON.stringify(game))).toEqual(game);
  const { workshop: _workshop, ...legacy } = game;
  const migrated = parseSaveJson(
    JSON.stringify({ ...legacy, schemaVersion: 1 }),
  );
  expect(migrated.schemaVersion).toBe(2);
  expect(migrated.workshop.seat).toBe("none");
  expect(() => parseSaveJson("{")).toThrow("error.fileNotJson");
  expect(() => parseSaveJson(JSON.stringify({ schemaVersion: 3 }))).toThrow(
    "error.newerFile",
  );
  expect(() => parseSaveJson(JSON.stringify({ ...game, coins: -1 }))).toThrow(
    "error.fileInvalid",
  );
});

it("imports atomically, advances revision, and preserves the previous save as backup", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const staleRepo = new IndexedDbRepository(name);
  const original = (await repo.load(NOW)).game;
  const stale = (await staleRepo.load(NOW)).game;
  const staleSnapshot = await staleRepo.getImportSnapshot();
  const previous = await repo.save(
    applyCommand(original, { type: "pet" }, NOW).game,
    original.revision,
  );
  const staleImport = parseSaveJson(
    JSON.stringify({ ...original, name: "Устаревший импорт" }),
  );
  await expect(
    staleRepo.importSave(staleImport, staleSnapshot),
  ).rejects.toBeInstanceOf(SaveConflict);
  expect((await repo.load(NOW)).game).toEqual(previous);

  const expected = await repo.getImportSnapshot();
  const imported = parseSaveJson(
    JSON.stringify({ ...previous, name: "Перенос" }),
  );

  const saved = await repo.importSave(imported, expected);
  expect(saved.name).toBe("Перенос");
  expect(saved.revision).toBe(previous.revision + 1);
  expect((await repo.load(NOW)).game).toEqual(saved);
  await expect(
    staleRepo.save(
      applyCommand(stale, { type: "pet" }, NOW).game,
      stale.revision,
    ),
  ).rejects.toBeInstanceOf(SaveConflict);

  await replace(name, "current", { broken: true });
  const recovered = await repo.load(NOW);
  expect(recovered.recovery).toBe(true);
  expect(recovered.game).toEqual(previous);
  await repo.close();
  await staleRepo.close();
});

it("rolls back both current and backup when an import write fails", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const original = (await repo.load(NOW)).game;
  const imported = parseSaveJson(
    JSON.stringify({ ...original, name: "Не сохранено" }),
  );
  const originalPut = IDBObjectStore.prototype.put;
  const putSpy = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (args[1] === "current") throw new Error("Quota exceeded");
      return originalPut.apply(this, args);
    });

  await expect(
    repo.importSave(imported, await repo.getImportSnapshot()),
  ).rejects.toMatchObject({
    text: { key: "error.import" },
    cause: { message: "Quota exceeded" },
  });
  putSpy.mockRestore();
  expect(await repo.load(NOW)).toEqual({ game: original, recovery: false });
  expect(await read(name, "backup")).toBeUndefined();
  await repo.close();
});

it("ignores an imported maximum revision and continues normal saves", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const store = createGameStore(repo, () => NOW);
  await store.getState().load();
  const imported = {
    ...store.getState().game!,
    revision: Number.MAX_SAFE_INTEGER,
  };
  await store
    .getState()
    .importSave(
      JSON.stringify(imported),
      await store.getState().getImportSnapshot(),
    );
  expect(store.getState().game?.revision).toBe(1);
  await store.getState().dispatch({ type: "pet" });
  expect(store.getState().game?.revision).toBe(2);
  await repo.close();

  const reopened = new IndexedDbRepository(name);
  expect((await reopened.load(NOW)).game.revision).toBe(2);
  await reopened.close();
});

it("refuses a local revision with no safe room for an import and preserves it", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const current = {
    ...freshGame(NOW),
    revision: Number.MAX_SAFE_INTEGER - 1,
  };
  await repo.load(NOW);
  await replace(name, "current", current);
  const snapshot = await repo.getImportSnapshot();
  await expect(repo.importSave(freshGame(NOW), snapshot)).rejects.toThrow(
    "error.counterNearlyFull",
  );
  expect(await read(name, "current")).toEqual(current);
  await repo.close();
});

it("quarantines the corrupt current record while importing over a valid backup", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const previous = (await repo.load(NOW)).game;
  await replace(name, "current", { broken: "primary" });
  await replace(name, "backup", previous);
  const imported = { ...freshGame(NOW), name: "Из файла" };
  const saved = await repo.importSave(imported, await repo.getImportSnapshot());
  expect(saved.name).toBe("Из файла");
  expect(await read(name, "quarantine")).toEqual({ broken: "primary" });
  expect(await read(name, "backup")).toEqual(previous);
  await repo.close();
});

it("allows a validated import when both stored records are corrupt", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  await repo.load(NOW);
  await replace(name, "current", { broken: "primary" });
  await replace(name, "backup", { broken: "backup" });
  const snapshot = await repo.getImportSnapshot();
  expect(snapshot).toEqual({
    current: { kind: "invalid" },
    backup: { kind: "invalid" },
  });
  const saved = await repo.importSave(
    { ...freshGame(NOW), name: "Восстановлен" },
    snapshot,
  );
  expect(saved.name).toBe("Восстановлен");
  expect(await read(name, "quarantine")).toEqual({ broken: "primary" });
  expect(await read(name, "quarantine:backup")).toEqual({
    broken: "backup",
  });
  await repo.close();
});

it("rejects import when a future-schema record is in the backup", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const current = (await repo.load(NOW)).game;
  const future = { ...current, schemaVersion: 3 };
  await replace(name, "backup", future);
  await expect(repo.getImportSnapshot()).rejects.toThrow("error.newerSave");
  await expect(
    repo.importSave(current, {
      current: { kind: "valid", revision: current.revision },
      backup: { kind: "missing" },
    }),
  ).rejects.toThrow("error.newerSave");
  expect(await read(name, "current")).toEqual(current);
  expect(await read(name, "backup")).toEqual(future);
  await repo.close();
});

it("binds import consent to the revision the store has shown", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const otherRepo = new IndexedDbRepository(name);
  const store = createGameStore(repo, () => NOW);
  const otherTab = createGameStore(otherRepo, () => NOW);
  await store.getState().load();
  await otherTab.getState().load();
  await otherTab.getState().dispatch({ type: "pet" });

  await expect(store.getState().getImportSnapshot()).rejects.toBeInstanceOf(
    SaveConflict,
  );
  await store.getState().load();
  await expect(store.getState().getImportSnapshot()).resolves.toMatchObject({
    current: { kind: "valid", revision: 1 },
  });
  await repo.close();
  await otherRepo.close();
});

it("refuses an import offered for a recovery that another tab already finished", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const otherRepo = new IndexedDbRepository(name);
  const { game } = await repo.load(NOW);
  await repo.save(applyCommand(game, { type: "feed" }, NOW).game, 0);
  await replace(name, "current", { broken: true });
  const store = createGameStore(repo, () => NOW);
  await store.getState().load();
  expect(store.getState().recovery).toBe(true);
  await expect(store.getState().getImportSnapshot()).resolves.toMatchObject({
    current: { kind: "invalid" },
  });

  const otherTab = createGameStore(otherRepo, () => NOW);
  await otherTab.getState().load();
  await otherTab.getState().recover();
  await expect(store.getState().getImportSnapshot()).rejects.toBeInstanceOf(
    SaveConflict,
  );
  await repo.close();
  await otherRepo.close();
});

it("does not replace a readable save that this tab failed to open", async () => {
  const repo = new IndexedDbRepository(unique());
  await repo.load(NOW);
  const store = createGameStore(repo, () => NOW);
  vi.spyOn(repo, "load").mockRejectedValueOnce(new Error("Временный сбой"));
  await store.getState().load();
  expect(store.getState().game).toBeUndefined();
  await expect(store.getState().getImportSnapshot()).rejects.toBeInstanceOf(
    SaveConflict,
  );
  await repo.close();
});

it("reports a confirmed import that meets a save in progress instead of dropping it", async () => {
  const repo = new IndexedDbRepository(unique());
  const store = createGameStore(repo, () => NOW);
  await store.getState().load();
  const file = JSON.stringify({ ...store.getState().game!, name: "Из файла" });
  const snapshot = await store.getState().getImportSnapshot();
  const saving = store.getState().dispatch({ type: "pet" });
  await expect(
    store.getState().importSave(file, snapshot),
  ).rejects.toBeInstanceOf(SaveConflict);
  await saving;
  expect(store.getState().game).toMatchObject({ name: "Мох", revision: 1 });
  await repo.close();
});

it("does not mention an import when an ordinary action meets a newer save", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const otherRepo = new IndexedDbRepository(name);
  const store = createGameStore(repo, () => NOW);
  const otherTab = createGameStore(otherRepo, () => NOW);
  await store.getState().load();
  await otherTab.getState().load();
  await otherTab.getState().dispatch({ type: "pet" });
  await store.getState().dispatch({ type: "feed" });
  expect(store.getState().error).toEqual({ key: "error.conflict" });
  await repo.close();
  await otherRepo.close();
});

it("explains an unreadable save in plain words instead of validator output", async () => {
  const name = unique();
  const repo = new IndexedDbRepository(name);
  const { game } = await repo.load(NOW);
  await replace(name, "current", { broken: "primary" });
  await replace(name, "backup", { broken: "backup" });
  await expect(repo.load(NOW)).rejects.toThrow("error.unreadable");
  await replace(name, "backup", { ...game, schemaVersion: 3 });
  await expect(repo.load(NOW)).rejects.toThrow("error.newerBackup");
  expect(await read(name, "current")).toEqual({ broken: "primary" });
  await repo.close();
});
