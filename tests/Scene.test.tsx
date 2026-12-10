import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { freshGame } from "../src/domain";
import { Scene } from "../src/Scene";

const pixi = vi.hoisted(() => ({
  init: vi.fn(),
  load: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock("pixi.js", () => ({
  Application: class {
    canvas = document.createElement("canvas");
    stage = { addChild: vi.fn() };
    ticker = { add: vi.fn() };
    init(...args: unknown[]) {
      return pixi.init(...args);
    }
    destroy(...args: unknown[]) {
      return pixi.destroy(...args);
    }
    start() {}
    stop() {}
  },
  Assets: { load: (...args: unknown[]) => pixi.load(...args) },
  Container: class {},
  Graphics: class {},
  Sprite: class {},
}));

beforeEach(() => {
  vi.clearAllMocks();
  pixi.init.mockResolvedValue(undefined);
  pixi.load.mockResolvedValue({});
});

const props = {
  game: freshGame(Date.UTC(2026, 8, 14)),
  effectId: 0,
  onPet: vi.fn(),
};

it("releases the Pixi app when initialization fails", async () => {
  pixi.init.mockRejectedValueOnce(new Error("WebGL unavailable"));
  render(<Scene {...props} />);

  expect(await screen.findByText(/Упрощённый вид/)).toBeTruthy();
  await waitFor(() => expect(pixi.destroy).toHaveBeenCalledOnce());
});

it("releases Pixi after React unmounts while initialization is pending", async () => {
  let finishInit!: () => void;
  pixi.init.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishInit = resolve;
      }),
  );
  const view = render(<Scene {...props} />);

  view.unmount();
  finishInit();
  await waitFor(() => expect(pixi.destroy).toHaveBeenCalledOnce());
});

it("releases the initialized Pixi app when an asset fails to load", async () => {
  pixi.load.mockRejectedValueOnce(new Error("Asset unavailable"));
  render(<Scene {...props} />);

  expect(await screen.findByText(/Упрощённый вид/)).toBeTruthy();
  await waitFor(() =>
    expect(pixi.destroy).toHaveBeenCalledWith(true, {
      children: true,
      texture: false,
    }),
  );
  expect(pixi.destroy).toHaveBeenCalledOnce();
});
