import { freshGame, parseGame, type Game } from "./domain";

export class SaveConflict extends Error {
  constructor(
    message = "Дом изменился в другой вкладке. Загрузите последнее сохранение.",
  ) {
    super(message);
  }
}
export class ImportConflict extends SaveConflict {
  constructor() {
    super(
      "Дом изменился в другой вкладке. Загрузите последнее сохранение и подтвердите импорт ещё раз.",
    );
  }
}
export type Loaded = { game: Game; recovery: boolean };
type SaveRecordSnapshot =
  | { kind: "missing" }
  | { kind: "invalid" }
  | { kind: "valid"; revision: number };
export type ImportSnapshot = {
  current: SaveRecordSnapshot;
  backup: SaveRecordSnapshot;
};
export interface SaveRepository {
  load(now: number): Promise<Loaded>;
  save(game: Game, expectedRevision: number): Promise<Game>;
  recover(expectedRevision: number): Promise<Game>;
  getImportSnapshot(): Promise<ImportSnapshot>;
  importSave(game: Game, expected: ImportSnapshot): Promise<Game>;
}

const snapshotRecord = (value: unknown): SaveRecordSnapshot => {
  if (value === undefined) return { kind: "missing" };
  if (newerVersion(value))
    throw new Error(
      "Сохранение создано новой версией приложения и не будет заменено.",
    );
  try {
    return { kind: "valid", revision: parseGame(value).revision };
  } catch {
    return { kind: "invalid" };
  }
};

const sameSnapshot = (a: ImportSnapshot, b: ImportSnapshot) =>
  a.current.kind === b.current.kind &&
  (a.current.kind !== "valid" ||
    (b.current.kind === "valid" &&
      a.current.revision === b.current.revision)) &&
  a.backup.kind === b.backup.kind &&
  (a.backup.kind !== "valid" ||
    (b.backup.kind === "valid" && a.backup.revision === b.backup.revision));

/** Whether the stored records are still the ones the player is looking at. */
export const snapshotMatchesView = (
  { current, backup }: ImportSnapshot,
  view: { game?: Game; recovery: boolean },
): boolean => {
  if (!view.game) return current.kind !== "valid" && backup.kind !== "valid";
  const shown = view.recovery ? backup : current;
  return (
    shown.kind === "valid" &&
    shown.revision === view.game.revision &&
    !(view.recovery && current.kind === "valid")
  );
};

const nextRevision = (revision: number) => {
  if (revision >= Number.MAX_SAFE_INTEGER)
    throw new Error("Счётчик сохранений исчерпан. Изменения не записаны.");
  return revision + 1;
};

export function parseSaveJson(text: string): Game {
  if (text.length > 1_000_000)
    throw new Error("Файл сохранения слишком большой.");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("Файл не является корректным JSON-сохранением.");
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "schemaVersion" in value &&
    typeof value.schemaVersion === "number" &&
    value.schemaVersion > 2
  ) {
    throw new Error(
      "Сохранение создано новой версией приложения. Оно не будет загружено.",
    );
  }
  try {
    return parseGame(value);
  } catch {
    throw new Error("Файл поврежден или имеет неподдерживаемый формат.");
  }
}
const newerVersion = (value: unknown): boolean =>
  typeof value === "object" &&
  value !== null &&
  "schemaVersion" in value &&
  typeof value.schemaVersion === "number" &&
  value.schemaVersion > 2;

export class IndexedDbRepository implements SaveRepository {
  private connection?: Promise<IDBDatabase>;
  constructor(private name = "little-hearth-v1") {}
  private open(): Promise<IDBDatabase> {
    this.connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("saves");
      request.onerror = () => {
        this.connection = undefined;
        reject(request.error);
      };
      request.onblocked = () => {
        this.connection = undefined;
        reject(new Error("Закройте старую вкладку игры и повторите."));
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          this.connection = undefined;
        };
        resolve(request.result);
      };
    });
    return this.connection;
  }
  async load(now: number): Promise<Loaded> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      // A readwrite transaction makes first launch safe even across two tabs.
      const tx = db.transaction("saves", "readwrite");
      const store = tx.objectStore("saves");
      const current = store.get("current");
      const backup = store.get("backup");
      let result: Loaded;
      let failure: unknown;
      backup.onsuccess = () => {
        try {
          if (current.result === undefined && backup.result === undefined) {
            const game = freshGame(now);
            store.put(game, "current");
            result = { game, recovery: false };
          } else {
            if (newerVersion(current.result))
              throw new Error(
                "Сохранение создано новой версией. Оно не будет перезаписано.",
              );
            try {
              result = { game: parseGame(current.result), recovery: false };
            } catch {
              if (newerVersion(backup.result))
                throw new Error(
                  "Резервная копия создана новой версией. Она не будет перезаписана.",
                );
              try {
                result = { game: parseGame(backup.result), recovery: true };
              } catch {
                throw new Error(
                  "Сохранение повреждено, исправной резервной копии нет. Данные не изменены.",
                );
              }
            }
          }
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(
          failure ?? tx.error ?? new Error("Не удалось открыть сохранение."),
        );
      tx.onerror = () => {
        /* onabort supplies the terminal result */
      };
    });
  }
  async save(game: Game, expectedRevision: number): Promise<Game> {
    parseGame(game);
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      const store = tx.objectStore("saves");
      const current = store.get("current");
      let saved: Game;
      let failure: unknown;
      current.onsuccess = () => {
        try {
          const previous = parseGame(current.result);
          if (
            previous.revision !== expectedRevision ||
            game.revision !== expectedRevision
          )
            throw new SaveConflict();
          saved = parseGame({
            ...game,
            revision: nextRevision(expectedRevision),
          });
          store.put(previous, "backup");
          store.put(saved, "current");
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(saved);
      tx.onabort = () =>
        reject(
          failure ??
            tx.error ??
            new Error("Не удалось сохранить. Изменение отменено."),
        );
      tx.onerror = () => {
        /* transaction abort is handled above */
      };
    });
  }
  async recover(expectedRevision: number): Promise<Game> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      const store = tx.objectStore("saves");
      const current = store.get("current");
      const backup = store.get("backup");
      let restored: Game;
      let failure: unknown;
      backup.onsuccess = () => {
        try {
          if (newerVersion(current.result))
            throw new Error("Нужна новая версия приложения.");
          let valid = false;
          try {
            parseGame(current.result);
            valid = true;
          } catch {
            /* only invalid current can be recovered */
          }
          if (valid) throw new SaveConflict();
          const previous = parseGame(backup.result);
          if (previous.revision !== expectedRevision) throw new SaveConflict();
          restored = parseGame({
            ...previous,
            revision: nextRevision(previous.revision),
          });
          if (current.result !== undefined)
            store.put(current.result, "quarantine");
          store.put(restored, "current");
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(restored);
      tx.onabort = () =>
        reject(
          failure ?? tx.error ?? new Error("Не удалось восстановить резерв."),
        );
    });
  }
  async getImportSnapshot(): Promise<ImportSnapshot> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("saves", "readonly");
      const store = tx.objectStore("saves");
      const current = store.get("current");
      const backup = store.get("backup");
      let snapshot: ImportSnapshot;
      let failure: unknown;
      backup.onsuccess = () => {
        try {
          snapshot = {
            current: snapshotRecord(current.result),
            backup: snapshotRecord(backup.result),
          };
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(snapshot);
      tx.onabort = () =>
        reject(
          failure ?? tx.error ?? new Error("Не удалось проверить сохранение."),
        );
    });
  }
  async importSave(game: Game, expected: ImportSnapshot): Promise<Game> {
    const imported = parseGame(game);
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      const store = tx.objectStore("saves");
      const current = store.get("current");
      const backup = store.get("backup");
      let saved: Game;
      let failure: unknown;
      backup.onsuccess = () => {
        try {
          const actual: ImportSnapshot = {
            current: snapshotRecord(current.result),
            backup: snapshotRecord(backup.result),
          };
          if (!sameSnapshot(actual, expected)) throw new ImportConflict();
          let previousCurrent: Game | undefined;
          let previousBackup: Game | undefined;
          try {
            previousCurrent = parseGame(current.result);
          } catch {
            // The valid backup can still be imported independently.
          }
          try {
            previousBackup = parseGame(backup.result);
          } catch {
            // Invalid backup is preserved in quarantine below.
          }
          const previous = previousCurrent ?? previousBackup;
          const highestLocalRevision = Math.max(
            previousCurrent?.revision ?? -1,
            previousBackup?.revision ?? -1,
          );
          if (highestLocalRevision >= Number.MAX_SAFE_INTEGER - 1)
            throw new Error(
              "Локальный счётчик сохранений почти исчерпан. Импорт отменён, чтобы сохранить возможность дальнейших действий.",
            );
          if (current.result !== undefined && !previousCurrent)
            store.put(current.result, "quarantine");
          if (backup.result !== undefined && !previousBackup)
            store.put(backup.result, "quarantine:backup");
          if (previous) store.put(previous, "backup");
          saved = parseGame({
            ...imported,
            revision: highestLocalRevision + 1,
          });
          store.put(saved, "current");
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(saved);
      tx.onabort = () =>
        reject(
          failure ??
            tx.error ??
            new Error("Не удалось заменить сохранение. Изменение отменено."),
        );
      tx.onerror = () => {
        /* onabort supplies the terminal result */
      };
    });
  }
  async close(): Promise<void> {
    (await this.connection)?.close();
    this.connection = undefined;
  }
}
