import { useEffect, useRef, useState } from "react";
import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  type Ticker,
} from "pixi.js";
import type { Game, Story } from "./domain";
import { feedTreatY } from "./sceneMotion";

type Props = {
  game: Game;
  effect?: string;
  effectId: number;
  story?: Story;
  onPet: () => void;
};
export function Scene(props: Props) {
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
        const [roomTexture, petTexture, scarfTexture] = await Promise.all([
          Assets.load("/assets/room.svg"),
          Assets.load("/assets/pet.svg"),
          Assets.load("/assets/scarf.svg"),
        ]);
        if (disposed) {
          destroyApp();
          return;
        }
        host.current?.appendChild(app.canvas);
        app.canvas.setAttribute("aria-hidden", "true");
        const room = new Sprite(roomTexture);
        room.width = 1000;
        room.height = 680;
        app.stage.addChild(room);
        const decor = new Graphics();
        app.stage.addChild(decor);
        const shadow = new Graphics()
          .ellipse(500, 541, 97, 20)
          .fill({ color: 0x75644c, alpha: 0.18 });
        app.stage.addChild(shadow);
        const neighbor = new Container();
        neighbor.position.set(500, 480);
        const pet = new Sprite(petTexture);
        pet.anchor.set(0.5, 0.7);
        pet.scale.set(0.86);
        const scarf = new Sprite(scarfTexture);
        scarf.anchor.copyFrom(pet.anchor);
        scarf.scale.copyFrom(pet.scale);
        neighbor.addChild(pet, scarf);
        app.stage.addChild(neighbor);
        neighbor.eventMode = "static";
        neighbor.cursor = "pointer";
        neighbor.on("pointertap", () => live.current.onPet());
        const sparkles = new Graphics();
        app.stage.addChild(sparkles);
        let oldCorner = "";
        let observedEffect = -1;
        let reaction = 0;
        let elapsed = 0;
        const tick = (ticker: Ticker) => {
          const { game, effect, effectId, story } = live.current;
          const reduced =
            game.reducedMotion ||
            (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
              false);
          elapsed += ticker.deltaMS / 1000;
          if (effectId !== observedEffect) {
            observedEffect = effectId;
            reaction = 2.7;
          }
          reaction = Math.max(0, reaction - ticker.deltaMS / 1000);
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
              decor.roundRect(613, 494, 83, 16, 3).fill(0x5a7d71);
              decor.roundRect(620, 489, 69, 10, 2).fill(0xf3e5c2);
              decor
                .moveTo(654, 488)
                .lineTo(654, 502)
                .stroke({ width: 2, color: 0xbba781 });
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
          scarf.visible = game.scarf;
          const readingHabit = game.habits.reading.length >= 3;
          const quietHabit = game.habits.meadow.length >= 3;
          const active = reaction > 0;
          neighbor.y =
            480 +
            (reduced
              ? 0
              : Math.sin(elapsed * (active ? 7 : quietHabit ? 1.2 : 2)) *
                (active ? 5 : 2));
          neighbor.rotation = reduced
            ? 0
            : active && effect === "pet"
              ? Math.sin(elapsed * 8) * 0.05
              : readingHabit && game.corner === "reading"
                ? -0.03
                : 0;
          sparkles.clear();
          if (active) {
            const lift = reduced ? 0 : (2.7 - reaction) * 17;
            const alpha = Math.min(1, reaction);
            if (effect === "feed") {
              for (let i = 0; i < 3; i++) {
                const x = 465 + i * 35;
                const y = feedTreatY(elapsed, i, lift, reduced);
                sparkles
                  .ellipse(x, y, 10, 7)
                  .fill({ color: i === 1 ? 0xb96954 : 0xd99b58, alpha });
                sparkles
                  .circle(x + 2, y - 5, 2)
                  .fill({ color: 0x75875e, alpha });
              }
            } else if (effect === "pet") {
              sparkles
                .poly([
                  465, 290, 453, 277, 440, 281, 439, 294, 465, 316, 491, 294,
                  490, 281, 477, 277,
                ])
                .fill({ color: 0xd88983, alpha });
            } else if (effect === "wash") {
              for (let i = 0; i < 5; i++) {
                sparkles
                  .circle(
                    430 + i * 34,
                    330 - (reduced ? 0 : lift * (0.65 + (i % 3) * 0.18)),
                    5 + (i % 3),
                  )
                  .stroke({ color: 0xa5c7c1, width: 2, alpha });
              }
            } else if (effect === "rest") {
              sparkles
                .circle(500, 300 - lift * 0.35, 18)
                .fill({ color: 0xe9c77f, alpha });
              sparkles
                .circle(509, 292 - lift * 0.35, 16)
                .fill({ color: 0xe6dcc4, alpha });
              for (let i = 0; i < 3; i++) {
                sparkles
                  .circle(455 + i * 45, 277 - lift * 0.4, 3)
                  .fill({ color: 0xe9c77f, alpha });
              }
            } else if (effect === "story" && story === "reading") {
              sparkles
                .poly([
                  452, 448, 489, 455, 526, 448, 526, 482, 489, 490, 452, 482,
                ])
                .fill(0xf8e9c8);
              sparkles
                .moveTo(489, 456)
                .lineTo(489, 486)
                .stroke({ color: 0x9d9478, width: 2 });
              sparkles
                .circle(500, 268 - lift * 0.35, 4)
                .fill({ color: 0xf3e3a3, alpha });
            } else if (effect === "story" && story === "meadow") {
              for (let i = 0; i < 4; i++) {
                const x = 450 + i * 32;
                const y = 303 - lift * 0.4 + (i % 2) * 12;
                sparkles
                  .ellipse(x, y, 5, 11)
                  .fill({ color: i % 2 ? 0x879c72 : 0xa6b587, alpha });
                sparkles
                  .moveTo(x - 6, y + 12)
                  .lineTo(x + 7, y - 11)
                  .stroke({ color: 0x728a68, width: 1, alpha });
              }
            } else {
              for (let i = 0; i < 4; i++) {
                sparkles
                  .circle(
                    390 + i * 70,
                    260 + Math.sin(i * 2) * 20 - lift,
                    3 + (i % 2),
                  )
                  .fill({ color: 0xf3e3a3, alpha });
              }
            }
          }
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
      aria-label={`Комната питомца ${props.game.name}. ${props.game.corner === "reading" ? "Уголок с книгой и лампой." : props.game.corner === "meadow" ? "Уголок с растениями и ковриком." : "Уютная комната у леса."}`}
    >
      {fallback && (
        <div className="fallback-scene">
          <img src="/assets/room.svg" alt="" />
          <img className="fallback-pet" src="/assets/pet.svg" alt="" />
          <span>Упрощённый вид · все действия доступны ниже</span>
        </div>
      )}
    </div>
  );
}
