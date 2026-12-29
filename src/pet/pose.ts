import type { PartId } from "./parts";

/**
 * One frozen moment of the character. Every field is a number, so any two
 * poses can be mixed and a clip can be interrupted without a jump.
 * Positions are in the 320 x 330 pet canvas; angles are in radians.
 */
export const NEUTRAL = {
  dx: 0,
  dy: 0,
  lean: 0,
  /** Height of the body: below 1 it sits lower and wider. */
  squash: 1,
  /** -1 looks left, 1 looks right. */
  turn: 0,
  faceY: 0,
  earLeft: 0,
  earRight: 0,
  footLeft: 0,
  footRight: 0,
  feetApart: 0,
  pawLeftX: 57,
  pawLeftY: 230,
  pawLeftTurn: 0.16,
  pawRightX: 264,
  pawRightY: 230,
  pawRightTurn: -0.16,
  /** 0 open, 1 closed. */
  blink: 0,
  lookX: 0,
  lookY: 0,
  happy: 0,
  sleepy: 0,
  mouth: 0,
  /** Puffed cheeks while chewing: -1 left, 1 right. */
  chew: 0,
  blush: 0.6,
  scarfSway: 0,
  treat: 0,
  treatX: 160,
  treatY: 200,
  bite: 0,
  crumbs: 0,
  sponge: 0,
  spongeX: 160,
  spongeY: 120,
  foam: 0,
  bubbles: 0,
  hearts: 0,
  sleepMarks: 0,
  book: 0,
  bookY: 250,
  /** A page on its way: 0 lies right, 1 lies left. */
  page: 0,
  tool: 0,
  toolX: 250,
  toolY: 190,
  toolTurn: 0,
  stars: 0,
  leaves: 0,
};
export type Pose = typeof NEUTRAL;

export function mix(from: Pose, to: Pose, amount: number): Pose {
  if (amount >= 1) return to;
  const result = { ...to };
  for (const key of Object.keys(to) as (keyof Pose)[])
    result[key] = from[key] + (to[key] - from[key]) * amount;
  return result;
}

/** a, b, c, d, tx, ty as in SVG `matrix()` and Pixi's Matrix. */
export type Transform = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
];
export type DrawItem = { part: PartId; at: Transform; alpha: number };

const multiply = (m: Transform, n: Transform): Transform => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const move = (x: number, y: number): Transform => [1, 0, 0, 1, x, y];
const around = (
  x: number,
  y: number,
  turn: number,
  scaleX = 1,
  scaleY = 1,
): Transform => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return multiply(
    multiply(move(x, y), [
      c * scaleX,
      s * scaleX,
      -s * scaleY,
      c * scaleY,
      0,
      0,
    ]),
    move(-x, -y),
  );
};
const place = (x: number, y: number, turn = 0, scaleX = 1, scaleY = scaleX) =>
  multiply(move(x, y), around(0, 0, turn, scaleX, scaleY));

/** The point of the pet canvas that stands on the floor. */
export const BASE = { x: 160, y: 300 };
export const TOOLS = { pencils: "pencil", stamps: "stamp" } as const;

/** Turns a pose into layers, back to front. Used by the scene and by previews. */
export function layout(
  pose: Pose,
  look: { scarf: boolean; tool?: keyof typeof TOOLS },
): DrawItem[] {
  const items: DrawItem[] = [];
  const add = (part: PartId, at: Transform, alpha = 1) => {
    if (alpha > 0.01) items.push({ part, at, alpha: Math.min(1, alpha) });
  };
  const root = multiply(
    move(pose.dx, pose.dy),
    around(BASE.x, BASE.y, pose.lean),
  );
  const body = multiply(
    root,
    around(BASE.x, 294, 0, 1 + (1 - pose.squash) * 0.62, pose.squash),
  );
  const onBody = (at: Transform) => multiply(body, at);
  const face = onBody(move(pose.turn * 19, pose.faceY));
  const onFace = (at: Transform) => multiply(face, at);

  add(
    "earLeft",
    onBody(
      multiply(
        move(pose.turn * 7, pose.faceY * 0.35),
        around(130, 100, pose.earLeft),
      ),
    ),
  );
  add(
    "earRight",
    onBody(
      multiply(
        move(pose.turn * 7, pose.faceY * 0.35),
        around(184, 106, pose.earRight),
      ),
    ),
  );
  add("footLeft", multiply(root, move(-pose.feetApart, -pose.footLeft)));
  add("footRight", multiply(root, move(pose.feetApart, -pose.footRight)));
  add("body", body);
  add("belly", onBody(move(pose.turn * 10, 0)));
  const cheek = (x: number, puff: number) =>
    around(x, 185, 0, 1 + puff * 0.2, 1 + puff * 0.45);
  if (look.scarf) {
    add("scarfTail", onBody(around(219, 234, pose.scarfSway)));
    add("scarf", body);
  }
  add("cheekLeft", onFace(cheek(93, Math.max(0, -pose.chew))), pose.blush);
  add("cheekRight", onFace(cheek(232, Math.max(0, pose.chew))), pose.blush);
  const closed = Math.max(pose.happy, pose.sleepy);
  const open = 1 - Math.max(pose.blink, closed * 1.6);
  if (open > 0.3) {
    const gaze = move(pose.lookX * 8, pose.lookY * 8);
    add("eyeLeft", onFace(multiply(gaze, around(112, 163, 0, 1, open))));
    add("eyeRight", onFace(multiply(gaze, around(211, 163, 0, 1, open))));
  } else
    add(
      pose.happy > Math.max(pose.sleepy, pose.blink)
        ? "happyEyes"
        : "sleepyEyes",
      face,
    );
  if (pose.mouth > 0.12)
    add(
      "mouth",
      onFace(around(163, 188, 0, 0.75 + pose.mouth * 0.35, pose.mouth)),
    );
  else add("smile", onFace(move(pose.chew * 3, 0)));
  add("nose", face);

  if (pose.foam > 0) {
    add(
      "foam",
      onBody(place(160 + pose.turn * 8, 84, 0, pose.foam)),
      pose.foam,
    );
    add("foam", onBody(place(98, 222, 0.2, pose.foam * 0.6)), pose.foam);
  }
  if (pose.book > 0) {
    const book = onBody(place(160, pose.bookY, 0, 0.55 + pose.book * 0.55));
    add("bookOpen", book, pose.book);
    if (pose.page > 0.02 && pose.page < 0.98)
      add(
        "bookPage",
        multiply(book, [Math.cos(pose.page * Math.PI), 0, 0, 1, 0, 0]),
        pose.book,
      );
  }
  if (pose.treat > 0)
    add(
      pose.bite >= 0.5 ? "treatBitten" : "treat",
      onBody(place(pose.treatX, pose.treatY, 0, 1.3 - pose.bite * 0.12)),
      pose.treat,
    );
  if (pose.sponge > 0)
    add(
      "sponge",
      onBody(place(pose.spongeX, pose.spongeY, -0.15)),
      pose.sponge,
    );
  add("pawLeft", onBody(place(pose.pawLeftX, pose.pawLeftY, pose.pawLeftTurn)));
  add(
    "pawRight",
    onBody(place(pose.pawRightX, pose.pawRightY, pose.pawRightTurn)),
  );

  if (pose.tool > 0 && look.tool)
    add(
      TOOLS[look.tool],
      onBody(place(pose.toolX, pose.toolY, pose.toolTurn, 1.35)),
      pose.tool,
    );

  // Particles follow one progress value each, so a frame is always repeatable.
  const rise = (
    part: PartId,
    progress: number,
    count: number,
    spot: (index: number, life: number) => [number, number, number, number],
  ) => {
    if (progress <= 0 || progress >= 1) return;
    for (let i = 0; i < count; i++) {
      const life = progress * 1.6 - (i / count) * 0.6;
      if (life <= 0 || life >= 1) continue;
      const [x, y, turn, scale] = spot(i, life);
      add(
        part,
        multiply(root, place(x, y, turn, scale)),
        Math.min(1, Math.sin(life * Math.PI) * 1.8),
      );
    }
  };
  rise("crumb", pose.crumbs, 5, (i, life) => [
    140 + i * 12,
    206 + life * life * 80,
    0,
    0.7 + (i % 2) * 0.4,
  ]);
  rise("bubble", pose.bubbles, 9, (i, life) => [
    160 + Math.sin(i * 2.4) * 118 + Math.sin(life * 5 + i) * 8,
    190 - life * 150 - (i % 3) * 26,
    0,
    0.55 + (i % 3) * 0.3,
  ]);
  rise("heart", pose.hearts, 4, (i, life) => [
    104 + i * 40 + Math.sin(life * 4 + i) * 8,
    62 - life * 74 - (i % 2) * 16,
    (i - 1.5) * 0.16,
    0.8 + (i % 2) * 0.35,
  ]);
  rise("sleepMark", pose.sleepMarks, 3, (i, life) => [
    232 + life * 46 + i * 6,
    120 - life * 86,
    0.12,
    0.6 + life * 0.7,
  ]);
  rise("star", pose.stars, 6, (i, life) => [
    160 + Math.cos(i * 1.05 + 0.4) * (90 + life * 66),
    150 + Math.sin(i * 1.05 + 0.4) * (90 + life * 50) * -1,
    life,
    0.7 + (i % 2) * 0.5,
  ]);
  rise("leafFloat", pose.leaves, 5, (i, life) => [
    -20 + life * 330,
    40 + i * 34 + Math.sin(life * 6 + i) * 22,
    life * 5 + i,
    0.8 + (i % 2) * 0.3,
  ]);
  return items;
}
