import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  place: vi.fn(),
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
    pivot = { set: vi.fn() };
    scale = { set: vi.fn() };
    addChild = vi.fn((child: unknown) => child);
  },
  Matrix: class {
    set() {
      return this;
    }
  },
  Graphics: class {
    visible = true;
    position = { set: vi.fn() };
    scale = { set: vi.fn() };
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
    setFromMatrix = pixi.place;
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

/** The room is shown at half size, so (250, 210) is the middle of the pet. */
async function liveScene(changes: Partial<typeof props> & object = {}) {
  const onPet = vi.fn();
  const view = render(<Scene {...props} {...changes} onPet={onPet} />);
  await waitFor(() => expect(pixi.tickerAdd).toHaveBeenCalledOnce());
  const canvas = document.querySelector<HTMLCanvasElement>(
    '[data-testid="room-scene"] canvas',
  )!;
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 500, 340);
  const tick = pixi.tickerAdd.mock.calls[0][0] as (t: unknown) => void;
  const frames = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) tick({ deltaMS: 1000 / 60 });
  };
  const send = (type: string, x: number, y: number) =>
    fireEvent(
      canvas,
      new PointerEvent(type, {
        bubbles: true,
        clientX: x,
        clientY: y,
        isPrimary: true,
        pointerId: 1,
        pointerType: "touch",
      }),
    );
  return { view, onPet, frames, send };
}

it("asks for petting once per stroke or tap, never for a scroll or a slip", async () => {
  const { onPet, send, frames } = await liveScene();
  const now = vi.spyOn(Event.prototype, "timeStamp", "get");
  now.mockReturnValue(10_000);
  send("pointerdown", 250, 210);
  for (const x of [265, 280, 260, 240, 250]) send("pointermove", x, 210);
  expect(onPet).not.toHaveBeenCalled(); // only when the hand lifts
  send("pointerup", 250, 210);
  expect(onPet).toHaveBeenCalledOnce();

  now.mockReturnValue(10_300); // rapid taps right after it
  for (let i = 0; i < 6; i++) {
    send("pointerdown", 250, 210);
    send("pointerup", 250, 210);
  }
  expect(onPet).toHaveBeenCalledOnce();

  now.mockReturnValue(12_000);
  send("pointerdown", 250, 210);
  send("pointercancel", 250, 260); // the browser took over to scroll
  send("pointerup", 250, 300);
  send("pointerdown", 250, 210);
  send("pointermove", 272, 210);
  send("pointerup", 272, 210);
  send("pointerdown", 20, 20);
  send("pointerup", 20, 20);
  expect(onPet).toHaveBeenCalledOnce();

  now.mockReturnValue(14_000);
  send("pointerdown", 250, 210);
  send("pointerup", 250, 210);
  expect(onPet).toHaveBeenCalledTimes(2);
  frames(1);
  now.mockRestore();
});

it("plays whole behaviours without asking for anything or changing the game", async () => {
  const freeze = <T extends object>(value: T): T => {
    Object.values(value).forEach(
      (v) => v && typeof v === "object" && freeze(v),
    );
    return Object.freeze(value);
  };
  const game = freeze({
    ...freshGame(Date.UTC(2026, 8, 14)),
    corner: "reading" as const,
  });
  const { view, onPet, frames } = await liveScene({ game });
  let effectId = 0;
  for (const effect of ["feed", "pet", "wash", "rest", "story", "finish"]) {
    view.rerender(
      <Scene
        game={game}
        effect={effect}
        effectId={++effectId}
        story="reading"
        onPet={onPet}
      />,
    );
    frames(4);
  }
  frames(30);
  expect(onPet).not.toHaveBeenCalled();
  expect(pixi.place).toHaveBeenCalled();
});

it("stops listening to the pointer after unmount", async () => {
  const { view, onPet, send } = await liveScene();
  view.unmount();
  send("pointerdown", 250, 210);
  send("pointerup", 250, 210);
  expect(onPet).not.toHaveBeenCalled();
});
