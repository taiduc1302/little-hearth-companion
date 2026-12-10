# Technical stability verification

Date: 2026-12-10 · Branch: `taiduc1302-technical-reliability` · Base revision: `283694cfb9de9b4c54dded5d00337bbd575be0c1`

## Results

- `corepack pnpm test` — passed: 5 test files, 46 tests.
- `corepack pnpm typecheck` — passed.
- `corepack pnpm build` — passed. Vite reported existing dependency-comment notices and a 557 KB renderer chunk size warning; neither blocked the build.
- `corepack pnpm exec prettier --check README.md src/persistence.ts src/store.ts src/App.tsx src/Scene.tsx tests/persistence.test.ts tests/App.test.tsx tests/Scene.test.tsx` — passed.
- `git diff --check` — passed.
- `corepack pnpm format:check` — fails on 11 files unchanged by this branch: `src/domain.ts`, `src/main.tsx`, `src/style.css`, `src/Workshop.tsx`, `tests/domain.test.ts`, `tests/setup.ts`, `tests/workshop.test.ts`, `package.json`, `tsconfig.json`, `vite.config.ts`, and `index.html`. Each exact file version at base revision `283694cfb9de9b4c54dded5d00337bbd575be0c1` also failed the Prettier CLI check through `git show <base>:<path> | corepack pnpm exec prettier --check --stdin-filepath <path>`. The unrelated files were not reformatted.

The package script `check` was not usable as a single command in this environment because its subcommands invoke bare `pnpm`, which is not on `PATH`. Its component checks were run directly through Corepack; the repository-wide formatting failure above remains.

## Production browser exercise

Built with `corepack pnpm build` and served with `corepack pnpm preview --host 127.0.0.1 --port 4173 --strictPort`. Opened `http://127.0.0.1:4173/` in the built-in Microsoft Edge WebView2 browser (Chromium/Edge 158).

- Pixi rendered the room and pet to a 1000 × 680 canvas; the fallback scene was absent.
- Fed the pet, reloaded, and confirmed the saved state remained.
- Clicked the save-export control; the resulting `application/json` download contained schema 2 and the current progress. Imported that exported data with a changed name; the page and IndexedDB reflected the import, and the previous game was retained as the backup.
- Rejected the confirmation prompt and verified that neither visible nor stored state changed.
- Submitted malformed JSON, a file larger than 1 MB, and schema version 3. Each produced the expected error without prompting for replacement or changing the current save.
- Corrupted the current IndexedDB record for the recovery scenario, reloaded, confirmed the recovery prompt and prior fed progress, restored the backup, and reloaded again to confirm persistence.

The browser exercised the file-input change handler using browser-created `File` objects; the native operating-system file chooser itself was not automated. Browser storage quota exhaustion was not forced; a deterministic IndexedDB write exception is covered by the transaction rollback test.

## Changed files

- `src/persistence.ts`, `src/store.ts`, `src/App.tsx`, `src/Scene.tsx`
- `tests/persistence.test.ts`, `tests/App.test.tsx`, `tests/Scene.test.tsx`
- `README.md`
- `docs/qa/technical-stability.md`

## Remaining limitations

- The application still stores progress only in the browser's IndexedDB; there is no cloud synchronization.
- A physical browser quota-exceeded condition and a real second-tab race were not induced in Edge. The repository test suite covers write-transaction rollback and stale revisions from a second repository connection.
- The repository-wide Prettier check remains blocked by the 11 pre-existing files listed above.
