import type { Message } from "./i18n/types";

/** An expected failure the player can read; `text` is translated on screen. */
export class GameError extends Error {
  constructor(
    readonly text: Message,
    options?: ErrorOptions,
  ) {
    super(text.key, options);
  }
}

/** Keeps known failures and gives anything unexpected a readable text. */
export function asGameError(cause: unknown, fallback: Message): GameError {
  if (cause instanceof GameError) return cause;
  const quota =
    cause instanceof DOMException && cause.name === "QuotaExceededError";
  return new GameError(quota ? { key: "error.quota" } : fallback, { cause });
}
