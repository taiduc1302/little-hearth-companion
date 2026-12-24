# Technical stability verification

Date: 2026-12-10 · Branch: `taiduc1302-technical-reliability` · Base revision: `283694cfb9de9b4c54dded5d00337bbd575be0c1`

## Results

- `corepack pnpm test` — passed: 5 test files, 56 tests (includes the reviewer follow-up regression cases).
- `corepack pnpm typecheck` — passed.
- `corepack pnpm build` — passed. Vite reported existing dependency-comment notices and a 557 KB renderer chunk size warning; neither blocked the build.
- `corepack pnpm exec prettier --check README.md src/persistence.ts src/store.ts src/App.tsx src/Scene.tsx tests/persistence.test.ts tests/App.test.tsx tests/Scene.test.tsx docs/qa/technical-stability.md` — passed.
- `git diff --check` — passed.
- `corepack pnpm format:check` — reports 11 files unchanged by this branch: `src/domain.ts`, `src/main.tsx`, `src/style.css`, `src/Workshop.tsx`, `tests/domain.test.ts`, `tests/setup.ts`, `tests/workshop.test.ts`, `package.json`, `tsconfig.json`, `vite.config.ts`, and `index.html`. The exact Git blobs for those paths at the base revision were independently formatted with the installed Prettier API; all 11 blobs were already formatted. The checked-out files use CRLF while Prettier's effective output uses LF, so the repository-wide failure is a line-ending mismatch, not a source-formatting violation in the committed baseline. No unrelated files were reformatted.

The package script `check` was not usable as a single command in this environment because its subcommands invoke bare `pnpm`, which is not on `PATH`. Its component checks were run directly through Corepack; the repository-wide formatting failure above remains.

## Production browser exercise

Built with `corepack pnpm build` and served with `corepack pnpm preview --host 127.0.0.1 --port 4173 --strictPort`. Opened `http://127.0.0.1:4173/` in the built-in Microsoft Edge WebView2 browser (Chromium/Edge 158).

- Pixi rendered the room and pet to a 1000 × 680 canvas; the fallback scene was absent.
- Fed the pet, reloaded, and confirmed the saved state remained.
- Clicked the save-export control; the resulting `application/json` download contained schema 2 and the current progress. Imported that exported data with a changed name; the page and IndexedDB reflected the import, and the previous game was retained as the backup.
- Rejected the confirmation prompt and verified that neither visible nor stored state changed.
- Submitted malformed JSON, a file larger than 1 MB, and schema version 3. Each produced the expected error without prompting for replacement or changing the current save.
- Corrupted the current IndexedDB record for the recovery scenario, reloaded, confirmed the recovery prompt and prior fed progress, restored the backup, and reloaded again to confirm persistence.
- On the final build, corrupted both current and backup, then used the load-error screen's file import to restore a valid JSON save. Verified both malformed entries remained in quarantine.
- Imported a save containing `Number.MAX_SAFE_INTEGER` revision, confirmed it received a small local revision, and completed another care action that persisted at the next revision.
- Changed the current record in another IndexedDB write during the import confirmation callback. Import rejected the stale snapshot, displayed the reload/reconfirm message, and retained the newer tab's save.
- Placed a schema-3 record in the backup while keeping current valid. The import confirmation was not shown and neither save record was overwritten.
- Repeated export-to-JSON and import of that exported save on the final build; the imported progress appeared in the UI and IndexedDB with a new local revision while the prior local game became backup.

The browser exercised the file-input change handler using browser-created `File` objects; the native operating-system file chooser itself was not automated. Browser storage quota exhaustion was not forced; a deterministic IndexedDB write exception is covered by the transaction rollback test. Pixi initialization/asset-pending unmount, late asset completion/rejection, listener and ticker teardown, canvas removal, and remount are covered by mocked lifecycle tests; the production browser confirmed the actual Pixi canvas renders, but did not automate navigating away from and back to the component.

## Changed files

- `src/persistence.ts`, `src/store.ts`, `src/App.tsx`, `src/Scene.tsx`
- `tests/persistence.test.ts`, `tests/App.test.tsx`, `tests/Scene.test.tsx`
- `README.md`
- `docs/qa/technical-stability.md`

## Follow-up audit

- Import consent now carries a snapshot of current and backup record kind/revision from before the confirmation prompt; IndexedDB compares that snapshot inside the same read/write transaction before changing any records. A stale snapshot raises `SaveConflict` and asks the player to reload and reconfirm.
- The import revision derives only from local valid records; an external `Number.MAX_SAFE_INTEGER` cannot exhaust a fresh local counter. Imports are refused when the local counter is too close to exhaustion to preserve at least one subsequent write. Normal save and recovery operations also guard safe-integer overflow.
- A JSON import is available on the load-error screen, so both-corrupt current/backup states can be restored. Any future-schema record in either current or backup blocks import before confirmation.
- Invalid current and/or backup records are quarantined independently when import replaces them; any valid prior record remains available as backup. The read/write transaction rolls back primary, backup, and quarantine updates together on write failure.
- Pixi teardown is idempotent and removes the canvas, registered ticker callback, and visibility listener. Deferred asset success/rejection after unmount cannot attach stage children or recreate a ticker. Tests cover late initialization, asset failure, asset completion after unmount, and remount cleanup.

## Remaining limitations

- The application still stores progress only in the browser's IndexedDB; there is no cloud synchronization.
- A physical browser quota-exceeded condition was not induced in Edge; the repository test suite covers rollback after a deterministic IndexedDB write failure. The Edge conflict scenario used a second transaction on the same origin during the prompt (not a separate OS tab); repository tests use two independent IndexedDB connections.
- The repository-wide Prettier check still reports the 11 unchanged CRLF worktree files listed above; their exact committed base contents pass Prettier.

## Second follow-up (2026-12-23)

Found while re-checking the coordinator review against `59b6a2c`, each covered by a regression test that failed before the fix:

- **Stale tab import (review item 1).** The transaction compared the snapshot taken when the file was chosen, but that snapshot was never compared with the state on screen. A tab showing an old revision could therefore confirm an import over newer progress from another tab. The store now refuses the snapshot unless it matches the displayed revision and recovery state, before any confirmation is shown. The player reloads and confirms again.
- A confirmed import that met a save already in progress was dropped without a message; it now reports the conflict.
- The conflict text for ordinary actions no longer mentions an import.
- **Load error text (review item 3).** With both copies unreadable, the recovery screen printed raw validator output. It now explains the situation in one sentence. A future-version backup is named as such.
- **Renderer cleanup (review item 5).** `app.destroy(true)` also cleared Pixi's global pools, so releasing one scene broke rendering in another live scene (`Cannot read properties of null (reading 'clear')`). Only the scene's own renderer and canvas are released now.

Browser evidence (Chromium via Playwright, Vite dev server, two tabs on one origin): stale import showed no confirmation and kept the newer save; after a reload the same file imported once, revision 1 to 2, with the newer save as backup. Four real mount/unmount cycles released four WebGL contexts, left no canvas behind, and the game's own scene stayed alive with an empty error log.

The 11 formatting failures listed above appear only in a CRLF checkout. With LF files `format:check` passes on this branch.
