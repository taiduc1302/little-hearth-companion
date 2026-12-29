import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { App } from "../src/App";
import { languageStore, LANGUAGE_KEY } from "../src/i18n";
import { IndexedDbRepository } from "../src/persistence";
import { createGameStore } from "../src/store";

vi.mock("../src/Scene", () => ({ Scene: () => <div aria-label="Room" /> }));

const cyrillic = /[\u0400-\u04FF]/;
const setup = () => {
  const repo = new IndexedDbRepository(`lang-${crypto.randomUUID()}`);
  return { repo, store: createGameStore(repo) };
};
/** All text a player can see or hear, without the pet's name and language names. */
const interfaceText = () => {
  const labels = [...document.querySelectorAll("[aria-label]")].map((el) =>
    el.getAttribute("aria-label"),
  );
  return [document.body.textContent, ...labels]
    .join("\n")
    .replaceAll("Мох", "")
    .replaceAll("Русский", "");
};
const saveFile = (text: string) => {
  const file = new File(["{}"], "save.json", { type: "application/json" });
  Object.defineProperty(file, "text", { value: async () => text });
  return file;
};

it("switches at once without touching the game, its save or the pet's name", async () => {
  const { repo, store } = setup();
  const save = vi.spyOn(repo, "save");
  render(<App store={store} />);
  fireEvent.click(
    (await screen.findAllByRole("button", { name: /Угостить/ }))[0],
  );
  // Shown under the room and, for the settings dialog, inside it.
  expect(
    await screen.findAllByText("Вкусно! Сосед довольно прикрыл глаза."),
  ).toHaveLength(2);
  await waitFor(() => expect(store.getState().busy).toBe(false));
  const before = structuredClone(store.getState().game);

  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  fireEvent.click(screen.getByRole("button", { name: "English" }));

  // The feedback from the last action is translated too, not left in Russian.
  expect(
    screen.getAllByText("Yum! Your neighbour's eyes close with delight."),
  ).toHaveLength(2);
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe("Quietwood — a little neighbour");
  expect(screen.getByRole("button", { name: "English" }).ariaPressed).toBe(
    "true",
  );
  expect(interfaceText()).not.toMatch(cyrillic);
  expect(screen.getByDisplayValue("Мох")).toBeTruthy();
  expect(store.getState().game).toEqual(before);
  expect(save).toHaveBeenCalledOnce();
  expect((await repo.load(Date.now())).game).toEqual(before);
  expect(JSON.stringify(before)).not.toContain("lang");
  expect(localStorage.getItem(LANGUAGE_KEY)).toBe("en");
  await repo.close();
});

it.each(["en", "vi"] as const)(
  "shows every tab in %s through care, a story and the workshop",
  async (lang) => {
    languageStore.getState().setLang(lang);
    const { repo, store } = setup();
    render(<App store={store} />);
    await screen.findByTestId("coins");
    const { dispatch } = store.getState();
    const seen: string[] = [interfaceText()];
    const look = (tab: number) => {
      fireEvent.click(document.querySelectorAll(".tabs button")[tab]);
      seen.push(interfaceText());
    };
    const [today, corner, album, workshop] = [0, 1, 2, 3];
    look(album); // still empty
    // Each action is checked on the tab where its texts change.
    for (const [command, tab] of [
      [{ type: "feed" }, today],
      [{ type: "corner", value: "reading" }, corner],
      [{ type: "story", value: "reading" }, today],
      [{ type: "scarf" }, corner],
      [{ type: "seat", value: "cushion" }, workshop],
      [{ type: "tool", value: "stamps" }, workshop],
      [{ type: "create" }, workshop],
      [{ type: "motif", value: "star" }, workshop],
      [{ type: "color", value: "clay" }, workshop],
      [{ type: "finish" }, workshop],
      [{ type: "pet" }, today],
      [{ type: "wash" }, today],
      [{ type: "rest" }, today],
      [{ type: "corner", value: "meadow" }, corner],
      [{ type: "story", value: "meadow" }, album],
      [{ type: "motion" }, today],
    ] as const) {
      await waitFor(() => expect(store.getState().busy).toBe(false));
      await dispatch(command);
      expect(store.getState().error).toBeUndefined();
      look(tab);
    }
    for (const text of seen) expect(text).not.toMatch(cyrillic);
    expect(store.getState().game).toMatchObject({ coins: 160, xp: 40 });
    await repo.close();
  },
);

it("explains errors, recovery and import in the chosen language", async () => {
  languageStore.getState().setLang("vi");
  const { repo, store } = setup();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(repo, "load").mockRejectedValueOnce(new Error("internal detail"));
  render(<App store={store} />);
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Không thể lưu lúc này. Hãy thử lại.",
  );
  // The language can be changed even while the home cannot be opened.
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(screen.getByRole("alert").textContent).toBe(
    "Saving is not available. Please try again.",
  );
  expect(interfaceText()).not.toMatch(cyrillic);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByTestId("coins");

  const input = screen.getByTestId("import-save");
  fireEvent.change(input, { target: { files: [saveFile("{")] } });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "This file is not a valid JSON save.",
  );
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const exported = JSON.stringify({
    ...store.getState().game,
    name: "Мой Pip",
  });
  fireEvent.change(input, { target: { files: [saveFile(exported)] } });
  await waitFor(() => expect(store.getState().game?.name).toBe("Мой Pip"));
  expect(confirm.mock.calls[0][0]).toContain("Load this save");
  expect(languageStore.getState().lang).toBe("en");
  confirm.mockRestore();
  await repo.close();
});
