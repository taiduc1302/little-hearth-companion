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
  await screen.findByText("Вкусно! Сосед довольно прикрыл глаза.");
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
    const tabs = () => [...document.querySelectorAll(".tabs button")];
    for (const command of [
      { type: "feed" },
      { type: "corner", value: "reading" },
      { type: "story", value: "reading" },
      { type: "scarf" },
      { type: "seat", value: "cushion" },
      { type: "tool", value: "stamps" },
      { type: "create" },
      { type: "motif", value: "star" },
      { type: "color", value: "clay" },
      { type: "finish" },
      { type: "pet" },
      { type: "wash" },
      { type: "rest" },
      { type: "corner", value: "meadow" },
      { type: "story", value: "meadow" },
      { type: "motion" },
    ] as const) {
      await waitFor(() => expect(store.getState().busy).toBe(false));
      await dispatch(command);
      expect(store.getState().error).toBeUndefined();
      for (const tab of tabs()) {
        fireEvent.click(tab);
        seen.push(interfaceText());
      }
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
