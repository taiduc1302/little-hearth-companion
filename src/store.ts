import { createStore } from "zustand/vanilla";
import { applyCommand, type Command, type Game, type Story } from "./domain";
import { asGameError } from "./errors";
import { nameNewPet, settleLanguage } from "./i18n";
import type { Message } from "./i18n/types";
import {
  ImportConflict,
  parseSaveJson,
  snapshotMatchesView,
  type ImportSnapshot,
  type SaveRepository,
} from "./persistence";

type Store = {
  game?: Game;
  busy: boolean;
  error?: Message;
  recovery: boolean;
  message: Message;
  effect?: string;
  story?: Story;
  effectId: number;
  load: () => Promise<void>;
  dispatch: (command: Command) => Promise<void>;
  recover: () => Promise<void>;
  getImportSnapshot: () => Promise<ImportSnapshot>;
  importSave: (text: string, expected: ImportSnapshot) => Promise<void>;
  fail: (cause: unknown) => void;
};
const errorText = (cause: unknown): Message => {
  const error = asGameError(cause, { key: "error.storage" });
  // The player reads a plain sentence; the technical reason stays findable.
  if (error.cause) console.error(error.cause);
  return error.text;
};
export function createGameStore(
  repository: SaveRepository,
  now = () => Date.now(),
) {
  return createStore<Store>((set, get) => ({
    busy: false,
    recovery: false,
    message: { key: "message.welcome" },
    effectId: 0,
    load: async () => {
      if (get().busy) return;
      set({ busy: true, error: undefined });
      try {
        const loaded = await repository.load(now(), nameNewPet);
        settleLanguage();
        set({
          ...loaded,
          story: undefined,
          effect: undefined,
          message: {
            key: loaded.recovery ? "message.backupFound" : "message.loaded",
          },
        });
      } catch (error) {
        set({ error: errorText(error) });
      } finally {
        set({ busy: false });
      }
    },
    dispatch: async (command) => {
      const { game, busy, recovery } = get();
      if (!game || busy || recovery) return;
      set({ busy: true, error: undefined });
      try {
        const result = applyCommand(game, command, now());
        // Publish the result only AFTER atomic persistence has completed.
        const saved = await repository.save(result.game, game.revision);
        set({
          game: saved,
          message: result.message,
          story: result.story,
          // A pet that is already full declines the treat instead of eating it.
          effect: result.message.key === "message.full" ? "full" : command.type,
          effectId: get().effectId + 1,
        });
      } catch (error) {
        set({ error: errorText(error) });
      } finally {
        set({ busy: false });
      }
    },
    recover: async () => {
      const { game, busy, recovery } = get();
      if (!game || busy || !recovery) return;
      set({ busy: true, error: undefined });
      try {
        const restored = await repository.recover(game.revision);
        set({
          game: restored,
          recovery: false,
          message: { key: "message.recovered" },
        });
      } catch (error) {
        set({ error: errorText(error) });
      } finally {
        set({ busy: false });
      }
    },
    getImportSnapshot: async () => {
      const snapshot = await repository.getImportSnapshot();
      // Consent covers only the state on screen, not one saved elsewhere since.
      if (!snapshotMatchesView(snapshot, get())) throw new ImportConflict();
      return snapshot;
    },
    importSave: async (text, expected) => {
      // The player has already confirmed, so never drop the import silently.
      if (get().busy) throw new ImportConflict();
      set({ busy: true, error: undefined });
      try {
        const imported = parseSaveJson(text);
        const saved = await repository.importSave(imported, expected);
        set({
          game: saved,
          recovery: false,
          message: { key: "message.imported" },
          effect: undefined,
          story: undefined,
          effectId: get().effectId + 1,
        });
      } catch (error) {
        set({ error: errorText(error) });
      } finally {
        set({ busy: false });
      }
    },
    fail: (cause) => set({ error: errorText(cause) }),
  }));
}
export type GameStore = ReturnType<typeof createGameStore>;
