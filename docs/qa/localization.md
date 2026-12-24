# Localization verification

Scope: issue #6, full Russian, English and Vietnamese interface.

## How it works

- `src/i18n/ru.ts` is the source catalogue. `en.ts` and `vi.ts` are typed against it, so a missing key, an extra key or a different parameter does not compile.
- Domain, storage and store return message keys with parameters, never finished sentences. Text is produced only while rendering, so the last feedback and any error follow a language switch at once.
- The choice is stored in `localStorage` under `little-hearth-language`. It is not part of the save, the export file or the save schema (still version 2). If browser storage is blocked, the choice lasts until the page is closed.
- Russian stays the default for new and existing players until they choose another language.
- The language picker is in the settings and on the "home could not be opened" screen.
- Dates and plurals use `Intl` (`ru`, `en-CA`, `vi`).
- Georgia has no glyphs for most Vietnamese letters (92 of 104 checked in the Windows font). Vietnamese headings use Palatino Linotype, Noto Serif or Times New Roman instead.
- Unexpected errors used to show raw technical text. They now show a translated sentence, and the original error goes to the console.

## Not translated on purpose

- The pet's name, including the starting name "Мох", because it is player data stored in the save.
- The OK and Cancel buttons of the browser's own confirmation window, which follow the browser language.
- The export file name.

## Text review

| Language   | Status                            |
| ---------- | --------------------------------- |
| Russian    | existing texts, kept              |
| English    | drafted, awaiting a native reader |
| Vietnamese | drafted, awaiting a native reader |

The names "Quietwood" and "Rừng Yên" for the game are proposals. They live in the `app.title`, `app.name` and `app.brand` keys.
