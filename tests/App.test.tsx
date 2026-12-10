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
    new Error("Хранилище заполнено"),
  );
  fireEvent.click(within(home).getByRole("button", { name: /Угостить/ }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Хранилище заполнено",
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
  vi.spyOn(repo, "save").mockRejectedValueOnce(new Error("Диск заполнен"));
  fireEvent.click(
    screen.getByRole("button", {
      name: "Поставить открытку дома",
    }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Диск заполнен",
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
