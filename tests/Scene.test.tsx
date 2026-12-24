import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Application } from "pixi.js";
import { freshGame } from "../src/domain";
import { Scene } from "../src/Scene";

const pixi = vi.hoisted(() => ({
  init: vi.fn(),
  load: vi.fn(),
  destroy: vi.fn(),
  tickerAdd: vi.fn(),
  tickerRemove: vi.fn(),
  stageAdd: vi.fn(),
}));

vi.mock("pixi.js", () => ({
  Application: class {
    canvas = document.createElement("canvas");
    stage = { addChild: pixi.stageAdd };
    ticker = { add: pixi.tickerAdd, remove: pixi.tickerRemove };
    init(...args: unknown[]) {
      return pixi.init(...args);
    }
    destroy(...args: unknown[]) {
      return pixi.destroy(this, ...args);
    }
    start() {}
    stop() {}
  },
  Assets: { load: (...args: unknown[]) => pixi.load(...args) },
  Container: class {
    position = { set: vi.fn() };
    addChild = vi.fn();
    on = vi.fn();
  },
  Graphics: class {
    ellipse() {
      return this;
    }
    fill() {
      return this;
    }
    stroke() {
      return this;
    }
    clear() {
      return this;
    }
    roundRect() {
      return this;
    }
    rect() {
      return this;
    }
    poly() {
      return this;
    }
    moveTo() {
      return this;
    }
    lineTo() {
      return this;
    }
    circle() {
      return this;
    }
  },
  Sprite: class {
    anchor = { set: vi.fn(), copyFrom: vi.fn() };
    scale = { set: vi.fn(), copyFrom: vi.fn() };
    width = 0;
    height = 0;
    visible = true;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  pixi.init.mockResolvedValue(undefined);
  pixi.load.mockResolvedValue({});
  pixi.destroy.mockImplementation((app: Application) => app.canvas.remove());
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
    expect(pixi.destroy).toHaveBeenCalledWith(
      expect.anything(),
      { removeView: true },
      { children: true, texture: false },
    ),
  );
  expect(pixi.destroy).toHaveBeenCalledOnce();
});

it("destroys promptly when unmounted during asset loading and ignores late success", async () => {
  let finishAssets!: (value: object) => void;
  const assets = new Promise<object>((resolve) => {
    finishAssets = resolve;
  });
  pixi.load.mockReturnValue(assets);
  const view = render(<Scene {...props} />);
  await waitFor(() => expect(pixi.load).toHaveBeenCalled());
  view.unmount();
  expect(pixi.destroy).toHaveBeenCalledOnce();
  finishAssets({});
  await waitFor(() => expect(pixi.destroy).toHaveBeenCalledOnce());
  expect(pixi.stageAdd).not.toHaveBeenCalled();
  expect(pixi.tickerAdd).not.toHaveBeenCalled();
  expect(
    document.querySelector('[data-testid="room-scene"] canvas'),
  ).toBeNull();
});

it("does not destroy twice when an asset rejects after unmount", async () => {
  let failAssets!: (error: Error) => void;
  const assets = new Promise<object>((_resolve, reject) => {
    failAssets = reject;
  });
  pixi.load.mockReturnValue(assets);
  const view = render(<Scene {...props} />);
  await waitFor(() => expect(pixi.load).toHaveBeenCalled());
  view.unmount();
  failAssets(new Error("Late asset failure"));
  await waitFor(() => expect(pixi.destroy).toHaveBeenCalledOnce());
  expect(pixi.stageAdd).not.toHaveBeenCalled();
});

it("removes its canvas, ticker callback, and visibility listener on unmount and remount", async () => {
  const addListener = vi.spyOn(document, "addEventListener");
  const removeListener = vi.spyOn(document, "removeEventListener");
  const first = render(<Scene {...props} />);
  await waitFor(() => expect(pixi.tickerAdd).toHaveBeenCalledOnce());
  const canvas = document.querySelector('[data-testid="room-scene"] canvas');
  expect(canvas).not.toBeNull();
  const visibilityRegistration = addListener.mock.calls.find(
    ([name]) => name === "visibilitychange",
  );
  expect(visibilityRegistration).toBeDefined();
  first.unmount();
  expect(canvas?.isConnected).toBe(false);
  expect(pixi.destroy).toHaveBeenCalledOnce();
  expect(pixi.tickerRemove).toHaveBeenCalledWith(
    pixi.tickerAdd.mock.calls[0][0],
  );
  expect(removeListener).toHaveBeenCalledWith(
    "visibilitychange",
    visibilityRegistration?.[1],
  );

  const second = render(<Scene {...props} />);
  await waitFor(() => expect(pixi.tickerAdd).toHaveBeenCalledTimes(2));
  const newCanvas = document.querySelector('[data-testid="room-scene"] canvas');
  expect(newCanvas).not.toBeNull();
  expect(newCanvas).not.toBe(canvas);
  second.unmount();
  expect(newCanvas?.isConnected).toBe(false);
  expect(pixi.destroy).toHaveBeenCalledTimes(2);
  addListener.mockRestore();
  removeListener.mockRestore();
});

it("keeps shared Pixi resources when a late scene is released beside a live one", async () => {
  let finishInit!: () => void;
  pixi.init.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishInit = resolve;
      }),
  );
  const first = render(<Scene {...props} />);
  first.unmount();
  const second = render(<Scene {...props} />);
  await waitFor(() => expect(pixi.tickerAdd).toHaveBeenCalledOnce());
  finishInit();
  await waitFor(() => expect(pixi.destroy).toHaveBeenCalledOnce());
  const rendererOptions = pixi.destroy.mock.calls[0][1];
  expect(rendererOptions).not.toBe(true);
  expect(rendererOptions).not.toHaveProperty("releaseGlobalResources", true);
  expect(document.querySelector('[data-testid="room-scene"] canvas')).not.toBe(
    null,
  );
  second.unmount();
});
