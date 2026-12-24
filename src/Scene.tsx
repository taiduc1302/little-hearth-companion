import { useEffect, useRef, useState } from "react";
import { Application, Assets, Graphics, Sprite, type Ticker } from "pixi.js";
import type { Game, Story } from "./domain";
import { useLanguage } from "./i18n";
import {
  advancePet,
  holdsBook,
  leanInto,
  newPet,
  petPose,
  react,
  stillPose,
} from "./pet/behavior";
import {
  asksForPetting,
  hitsPet,
  isStroke,
  moveGesture,
  PET_PAUSE_MS,
  startGesture,
  type Gesture,
  type Point,
} from "./pet/gesture";
import { createPetView, loadPetTextures } from "./pet/view";

type Props = {
  game: Game;
  effect?: string;
  effectId: number;
  story?: Story;
  onPet: () => void;
};
export function Scene(props: Props) {
  const { t } = useLanguage();
  const host = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    live.current = props;
  });
  useEffect(() => {
    let disposed = false;
    let initialized = false;
    let destroyed = false;
    let detachTicker: (() => void) | undefined;
    const listeners = new AbortController();
    const app = new Application();
    const pause = () => {
      if (initialized && !destroyed) {
        if (document.hidden) app.stop();
        else app.start();
      }
    };
    const destroyApp = () => {
      if (destroyed) return;
      destroyed = true;
      document.removeEventListener("visibilitychange", pause);
      listeners.abort();
      try {
        app.canvas?.parentNode?.removeChild(app.canvas);
      } catch {
        // The canvas may not exist when renderer initialization fails.
      }
      detachTicker?.();
      try {
        // `true` would also clear Pixi's global pools and break another live scene.
        app.destroy({ removeView: true }, { children: true, texture: false });
      } catch {
        // Initialization can fail before Pixi has created a renderer.
      }
    };
    void (async () => {
      try {
        await app.init({
          width: 1000,
          height: 680,
          backgroundAlpha: 0,
          antialias: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          preference: "webgl",
        });
        initialized = true;
        if (disposed) {
          destroyApp();
          return;
        }
        const [roomTexture, petTextures] = await Promise.all([
          Assets.load("/assets/room.svg"),
          loadPetTextures(),
        ]);
        if (disposed) {
          destroyApp();
          return;
        }
        host.current?.appendChild(app.canvas);
        app.canvas.setAttribute("aria-hidden", "true");
        // Pixi blocks touch scrolling on its canvas. Swiping up or down over
        // the room must still scroll the page; sideways strokes reach the pet.
        app.canvas.style.touchAction = "pan-y";
        const room = new Sprite(roomTexture);
        room.width = 1000;
        room.height = 680;
        app.stage.addChild(room);
        const decor = new Graphics();
        app.stage.addChild(decor);
        const floorBook = new Graphics();
        floorBook.roundRect(613, 494, 83, 16, 3).fill(0x5a7d71);
        floorBook.roundRect(620, 489, 69, 10, 2).fill(0xf3e5c2);
        floorBook
          .moveTo(654, 488)
          .lineTo(654, 502)
          .stroke({ width: 2, color: 0xbba781 });
        const view = createPetView(petTextures);
        app.stage.addChild(floorBook, view.shadow, view.character);
        let oldCorner = "";
        let observedEffect = live.current.effectId;
        let pet = newPet();
        let gesture: Gesture | undefined;
        let hover: Point | undefined;
        let askedAt = -Infinity;
        // Eased towards the hand and the pointer so nothing snaps.
        let touch = { side: 0, strength: 0 };
        let gaze = { x: 0, y: 0 };
        const toRoom = (event: PointerEvent): Point => {
          const box = app.canvas.getBoundingClientRect();
          return {
            x: ((event.clientX - box.left) / box.width) * 1000,
            y: ((event.clientY - box.top) / box.height) * 680,
          };
        };
        const on = (
          type:
            | "pointerdown"
            | "pointermove"
            | "pointerup"
            | "pointercancel"
            | "pointerleave",
          handle: (event: PointerEvent, point: Point) => void,
        ) =>
          app.canvas.addEventListener(
            type,
            (event) => {
              if (event.isPrimary) handle(event, toRoom(event));
            },
            { signal: listeners.signal },
          );
        on("pointerdown", (event, point) => {
          if (event.button !== 0 || !hitsPet(point, pet.at)) return;
          gesture = startGesture(point);
          // Keeps the end of the stroke even if the hand leaves the room.
          app.canvas.setPointerCapture?.(event.pointerId);
        });
        on("pointermove", (event, point) => {
          if (gesture) gesture = moveGesture(gesture, point, pet.at);
          if (event.pointerType === "mouse") hover = point;
          app.canvas.style.cursor = hitsPet(point, pet.at) ? "pointer" : "";
        });
        on("pointerup", (event, point) => {
          const asks = gesture && asksForPetting(gesture, point, pet.at);
          gesture = undefined;
          if (!asks || event.timeStamp - askedAt < PET_PAUSE_MS) return;
          askedAt = event.timeStamp;
          live.current.onPet();
        });
        on("pointercancel", () => (gesture = undefined));
        on("pointerleave", () => (hover = undefined));
        const tick = (ticker: Ticker) => {
          const { game, effect, effectId, story } = live.current;
          const reduced =
            game.reducedMotion ||
            (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
              false);
          const seconds = ticker.deltaMS / 1000;
          const asked = effectId !== observedEffect;
          observedEffect = effectId;
          if (asked) pet = react(pet, effect, game.corner, story);
          // An imported save can bring another corner without that effect.
          if (oldCorner && oldCorner !== game.corner && effect !== "corner")
            pet = react(pet, "corner", game.corner);
          pet = advancePet(pet, seconds, {
            corner: game.corner,
            habit:
              game.corner !== "bare" && game.habits[game.corner].length >= 3,
            reduced,
            held: gesture !== undefined,
          });
          if (oldCorner !== game.corner) {
            oldCorner = game.corner;
            decor.clear();
            const reading = game.corner === "reading";
            decor
              .ellipse(497, 538, 230, 76)
              .fill(
                game.corner === "bare"
                  ? 0xc6b18f
                  : reading
                    ? 0xbc8d72
                    : 0x92a58a,
              );
            decor
              .ellipse(497, 538, 211, 62)
              .stroke({ color: 0xf2dfb7, width: 3, alpha: 0.5 });
            if (reading) {
              decor.roundRect(221, 411, 121, 19, 8).fill(0x967753);
              decor.rect(236, 426, 9, 82).rect(320, 426, 9, 82).fill(0x856947);
              decor.rect(274, 284, 8, 130).fill(0x9b8156);
              decor
                .poly([242, 300, 253, 245, 304, 245, 320, 300])
                .fill(0xe5ba77);
              decor.ellipse(279, 300, 40, 8).fill(0xf4d493);
            } else if (game.corner === "meadow") {
              decor.ellipse(302, 455, 67, 32).fill(0xdec5a4);
              decor.ellipse(302, 448, 65, 29).fill(0xe7d5b5);
              decor.roundRect(638, 475, 84, 47, 12).fill(0xbc926d);
              decor.ellipse(681, 474, 44, 13).fill(0xa87953);
              for (let i = 0; i < 5; i++) {
                decor
                  .ellipse(654 + i * 13, 454 - Math.sin(i) * 19, 12, 26)
                  .fill(i % 2 ? 0x879c72 : 0xa6b587);
              }
            }
          }
          let pose = reduced ? stillPose(pet) : petPose(pet);
          if (!reduced) {
            const ease = Math.min(1, seconds * 9);
            const stroked = gesture && isStroke(gesture);
            const side = (x: number) =>
              Math.max(-1, Math.min(1, (x - pet.at.x) / (110 * pet.at.scale)));
            touch = {
              side:
                touch.side +
                ((stroked ? side(gesture!.last.x) : 0) - touch.side) * ease,
              strength:
                touch.strength + ((stroked ? 1 : 0) - touch.strength) * ease,
            };
            // Curious about the mouse, but only while it has nothing to do.
            const seen = pet.clip === "idle" ? hover : undefined;
            const height = seen ? (seen.y - pet.at.y + 150) / 220 : 0;
            gaze = {
              x: gaze.x + ((seen ? side(seen.x) : 0) - gaze.x) * ease,
              y: gaze.y + (Math.max(-1, Math.min(1, height)) - gaze.y) * ease,
            };
            pose = leanInto(
              {
                ...pose,
                lookX: Math.max(-1, Math.min(1, pose.lookX + gaze.x)),
                lookY: Math.max(-1, Math.min(1, pose.lookY + gaze.y)),
                turn: pose.turn + gaze.x * 0.25,
              },
              touch,
            );
          }
          floorBook.visible = game.corner === "reading" && !holdsBook(pose);
          const { tool } = game.workshop;
          view.update(pose, pet.at, {
            scarf: game.scarf,
            tool: tool === "none" ? undefined : tool,
          });
        };
        app.ticker.add(tick);
        detachTicker = () => app.ticker.remove(tick);
        document.addEventListener("visibilitychange", pause);
        pause();
      } catch {
        if (!disposed) setFallback(true);
        destroyApp();
      }
    })();
    return () => {
      disposed = true;
      if (initialized) destroyApp();
    };
  }, []);
  return (
    <div
      className="scene"
      ref={host}
      data-testid="room-scene"
      role="img"
      aria-label={t("scene.label", {
        name: props.game.name,
        corner: t(`scene.${props.game.corner}`),
      })}
    >
      {fallback && (
        <div className="fallback-scene">
          <img src="/assets/room.svg" alt="" />
          <img className="fallback-pet" src="/assets/pet.svg" alt="" />
          <span>{t("scene.fallback")}</span>
        </div>
      )}
    </div>
  );
}
