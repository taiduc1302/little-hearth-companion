import { NEUTRAL, type Pose } from "./pose";

type Key = readonly [time: number, value: number];

/** Value at `time` on a track of keys, easing in and out of every key. */
export function track(time: number, ...keys: Key[]): number {
  if (time <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [end, to] = keys[i];
    if (time < end) {
      const [start, from] = keys[i - 1];
      const part = (time - start) / (end - start);
      return from + (to - from) * part * part * (3 - 2 * part);
    }
  }
  return keys[keys.length - 1][1];
}
const progress = (time: number, start: number, end: number) =>
  Math.min(1, Math.max(0, (time - start) / (end - start)));
const wave = (time: number, perSecond: number, size: number) =>
  Math.sin(time * perSecond * Math.PI * 2) * size;
/** 1 while inside the window, with soft edges. */
const during = (time: number, start: number, end: number, edge = 0.15) =>
  track(time, [start, 0], [start + edge, 1], [end - edge, 1], [end, 0]);

const REST = NEUTRAL;
const pose = (changes: Partial<Pose>): Pose => ({ ...REST, ...changes });

export type Clip = {
  seconds: number;
  /** The moment that explains the clip in one still picture. */
  still: number;
  sample: (time: number) => Pose;
};

function idle(time: number): Pose {
  const breath = wave(time, 0.29, 1);
  const cycle = time % 11;
  const blinkTime = time % 4.3;
  const twitch = time % 7.1;
  const glance = track(
    cycle,
    [2.6, 0],
    [2.9, 1],
    [4.4, 1],
    [4.7, 0],
    [7, 0],
    [7.3, -1],
    [8.6, -1],
    [8.9, 0],
  );
  return pose({
    squash: 1 + breath * 0.014,
    turn: glance * 0.55,
    lookX: glance,
    lean: glance * 0.012,
    blink: Math.max(
      during(blinkTime, 3.9, 4.12, 0.08),
      time % 8.6 > 4.3 ? during(blinkTime, 4.14, 4.3, 0.07) : 0,
    ),
    earLeft:
      breath * 0.02 +
      during(twitch, 5.6, 6.2, 0.1) * wave(twitch, 5, 0.16) +
      glance * 0.05,
    earRight:
      breath * -0.02 +
      during(twitch, 1.4, 1.9, 0.1) * wave(twitch, 5, 0.16) +
      glance * 0.05,
    pawLeftY: REST.pawLeftY - breath * 1.6,
    pawRightY: REST.pawRightY - breath * 1.6,
    scarfSway: breath * 0.03,
  });
}

function pet(time: number): Pose {
  const enjoy = track(time, [0.22, 0], [0.55, 1], [1.9, 1], [2.2, 0]);
  const sway = wave(time, 0.95, enjoy);
  return pose({
    // Rises to meet the hand, melts under it, then pops back up.
    squash:
      track(
        time,
        [0, 1],
        [0.2, 1.06],
        [0.55, 0.92],
        [1.9, 0.93],
        [2.15, 1.05],
        [2.4, 1],
      ) +
      Math.abs(sway) * 0.02,
    lean:
      track(time, [0, 0], [0.2, -0.03], [0.55, 0.08], [1.9, 0.08], [2.3, 0]) +
      sway * 0.035,
    faceY: enjoy * -5,
    lookY: track(time, [0, 0], [0.18, -1], [0.4, -1], [0.6, 0]),
    earLeft:
      track(
        time,
        [0, 0],
        [0.18, 0.14],
        [0.55, -0.5],
        [1.9, -0.46],
        [2.2, 0.08],
        [2.4, 0],
      ) +
      sway * 0.05,
    earRight:
      track(
        time,
        [0, 0],
        [0.18, -0.14],
        [0.55, 0.5],
        [1.9, 0.46],
        [2.2, -0.08],
        [2.4, 0],
      ) +
      sway * 0.05,
    happy: enjoy,
    blush: 0.6 + enjoy * 0.4,
    pawLeftX: REST.pawLeftX + enjoy * 44,
    pawLeftY: REST.pawLeftY - enjoy * 8,
    pawLeftTurn: REST.pawLeftTurn - enjoy * 0.5,
    pawRightX: REST.pawRightX - enjoy * 44,
    pawRightY: REST.pawRightY - enjoy * 8,
    pawRightTurn: REST.pawRightTurn + enjoy * 0.5,
    scarfSway: sway * 0.1,
    hearts: progress(time, 0.4, 2.4),
  });
}

function feed(time: number): Pose {
  const bringing = track(time, [0.5, 0], [0.85, 1]);
  const holding = track(time, [0.05, 0], [0.35, 1], [2.05, 1], [2.35, 0]);
  const chewing = Math.max(during(time, 1.05, 1.65), during(time, 2.05, 2.75));
  return pose({
    // Stretches towards the treat, bites twice, swallows with a small bounce.
    squash:
      track(
        time,
        [0, 1],
        [0.35, 1.07],
        [0.95, 0.96],
        [1.1, 1],
        [2.75, 1],
        [2.9, 0.93],
        [3.05, 1.05],
        [3.3, 1],
      ) +
      chewing * wave(time, 3.2, 0.018),
    turn: track(time, [0, 0], [0.3, 0.6], [0.55, 0.6], [0.85, 0]),
    lookX: track(time, [0, 0], [0.25, 1], [0.55, 1], [0.8, 0]),
    lookY: track(
      time,
      [0, 0],
      [0.25, -0.2],
      [0.85, 0.9],
      [1.05, 0.2],
      [1.3, 0],
    ),
    earLeft:
      track(time, [0, 0], [0.3, 0.2], [0.9, 0.12], [1.2, 0], [3.3, 0]) +
      chewing * wave(time, 3.2, 0.05),
    earRight:
      track(time, [0, 0], [0.3, -0.2], [0.9, -0.12], [1.2, 0], [3.3, 0]) -
      chewing * wave(time, 3.2, 0.05),
    mouth: Math.max(
      during(time, 0.6, 1.0, 0.12),
      during(time, 1.62, 2.0, 0.12),
    ),
    chew: chewing * wave(time, 1.6, 1),
    happy: track(time, [2.0, 0], [2.15, 1], [2.95, 1], [3.15, 0]),
    blush: 0.6 + during(time, 1, 3.2, 0.3) * 0.3,
    treat: track(time, [0.05, 0], [0.25, 1], [1.92, 1], [2.0, 0]),
    treatX: 268 - bringing * 104,
    treatY: 168 + bringing * 26,
    bite: time < 0.95 ? 0 : 1,
    crumbs: time < 1.8 ? progress(time, 0.95, 1.6) : progress(time, 1.95, 2.6),
    pawRightX: REST.pawRightX + holding * (8 - bringing * 78),
    pawRightY: REST.pawRightY + holding * (-32 + bringing * 22),
    pawRightTurn: REST.pawRightTurn + holding * bringing * -0.6,
    pawLeftX: REST.pawLeftX + holding * bringing * 74,
    pawLeftY: REST.pawLeftY - holding * bringing * 10,
    pawLeftTurn: REST.pawLeftTurn + holding * bringing * 0.6,
  });
}

function full(time: number): Pose {
  const calm = during(time, 0.1, 1.9, 0.25);
  return pose({
    // A kind "no, thank you": a slow head shake and a paw on a round belly.
    turn: during(time, 0.3, 1.5, 0.2) * wave(time - 0.3, 1.25, 0.7),
    squash: 1 - calm * 0.05,
    happy: during(time, 0.3, 1.7, 0.2),
    earLeft: calm * -0.22,
    earRight: calm * 0.22,
    pawRightX: REST.pawRightX - calm * 84 + calm * wave(time, 1.4, 9),
    pawRightY: REST.pawRightY + calm * 10 + calm * wave(time + 0.18, 1.4, 7),
    pawRightTurn: REST.pawRightTurn - calm * 0.9,
    blush: 0.6 + calm * 0.2,
  });
}

function wash(time: number): Pose {
  const scrub = during(time, 0.35, 1.75, 0.2);
  const shake = during(time, 1.8, 2.45, 0.12);
  const jitter = wave(time, 6.5, shake);
  const reach = track(time, [0.05, 0], [0.4, 1], [1.7, 1], [1.95, 0]);
  const spongeX = 160 + wave(time, 1.3, 58);
  return pose({
    // Squeezes the eyes shut, scrubs the head, shakes dry and fluffs up.
    squash:
      track(
        time,
        [0, 1],
        [0.3, 0.93],
        [1.75, 0.95],
        [2.05, 0.9],
        [2.55, 1.08],
        [2.8, 0.98],
        [3.1, 1],
      ) +
      scrub * wave(time, 2.6, 0.012),
    lean: scrub * wave(time, 1.3, 0.05) + jitter * 0.1,
    turn: jitter * 0.5,
    faceY: scrub * 4,
    happy: track(time, [0.12, 0], [0.3, 1], [2.75, 1], [2.95, 0]),
    earLeft:
      track(time, [0, 0], [0.3, -0.35], [1.75, -0.3], [2.5, 0.18], [3.1, 0]) +
      jitter * 0.4,
    earRight:
      track(time, [0, 0], [0.3, 0.35], [1.75, 0.3], [2.5, -0.18], [3.1, 0]) +
      jitter * 0.4,
    sponge: track(time, [0.05, 0], [0.3, 1], [1.7, 1], [1.9, 0]),
    spongeX,
    spongeY: 92 - Math.cos((spongeX - 160) / 60) * 14,
    foam: track(time, [0.5, 0], [1.3, 1], [1.85, 1], [2.2, 0]),
    bubbles: progress(time, 0.5, 2.8),
    pawRightX: REST.pawRightX + reach * (spongeX + 26 - REST.pawRightX),
    pawRightY: REST.pawRightY + reach * (108 - REST.pawRightY),
    pawRightTurn: REST.pawRightTurn - reach * 0.5,
    pawLeftX: REST.pawLeftX + scrub * 26,
    pawLeftY: REST.pawLeftY - scrub * 12 + scrub * wave(time, 2.6, 5),
    scarfSway: jitter * 0.3,
    stars: progress(time, 2.3, 3.1),
  });
}

function rest(time: number): Pose {
  const yawn = track(time, [0.1, 0], [0.55, 1], [1.05, 1], [1.4, 0]);
  const asleep = track(time, [1.3, 0], [1.95, 1], [4.1, 1], [4.6, 0]);
  const breath = wave(time, 0.42, asleep);
  return pose({
    // Yawns with a stretch, curls into a loaf, breathes slowly, wakes up.
    squash:
      track(
        time,
        [0, 1],
        [0.6, 1.07],
        [1.05, 1.06],
        [1.95, 0.72],
        [4.1, 0.72],
        [4.65, 1.05],
        [5, 1],
      ) +
      breath * 0.02,
    faceY: yawn * -8 + asleep * 26,
    mouth: yawn,
    sleepy: track(time, [0.15, 0], [0.45, 1], [4.15, 1], [4.45, 0]),
    lookY: track(time, [4.4, 0.6], [5, 0]),
    earLeft: yawn * -0.25 - asleep * 0.62 + breath * 0.03,
    earRight: yawn * 0.25 + asleep * 0.62 - breath * 0.03,
    pawLeftX: REST.pawLeftX - yawn * 12 + asleep * 58,
    pawLeftY: REST.pawLeftY - yawn * 96 + asleep * 34,
    pawLeftTurn: REST.pawLeftTurn - yawn * 0.5 - asleep * 1.3,
    pawRightX: REST.pawRightX + yawn * 12 - asleep * 58,
    pawRightY: REST.pawRightY - yawn * 96 + asleep * 34,
    pawRightTurn: REST.pawRightTurn + yawn * 0.5 + asleep * 1.3,
    feetApart: asleep * 10,
    blush: 0.6 + asleep * 0.2,
    sleepMarks: progress(time, 2, 4.4),
  });
}

function read(time: number): Pose {
  const held = track(time, [0.75, 0], [1.2, 1], [5.7, 1], [6.15, 0]);
  const reading = track(time, [1.1, 0], [1.4, 1], [4.9, 1], [5.2, 0]);
  // Along a line, then a quick look back to the start of the next one.
  const line = track((time + 0.5) % 0.95, [0, 0], [0.75, 1], [0.95, 0]);
  const pages = [
    [2.35, 2.85],
    [3.95, 4.45],
  ] as const;
  const turning = pages.find(([start, end]) => time >= start && time < end);
  const page = turning ? progress(time, turning[0], turning[1]) : 0;
  const flip = page > 0 ? Math.sin(page * Math.PI) : 0;
  const surprise = during(time, 2.9, 3.6, 0.15);
  return pose({
    // Notices the book, scoops it up, follows the lines, looks up at the end.
    squash:
      track(
        time,
        [0, 1],
        [0.45, 1.04],
        [0.85, 0.86],
        [1.25, 0.95],
        [5.7, 0.95],
        [6.1, 0.9],
        [6.5, 1],
      ) +
      surprise * 0.03,
    turn:
      track(
        time,
        [0, 0],
        [0.3, 0.9],
        [0.9, 0.9],
        [1.25, 0],
        [5.8, 0],
        [6.05, 0.7],
        [6.5, 0],
      ) +
      reading * (line - 0.5) * 0.16,
    lean: track(
      time,
      [0.4, 0],
      [0.85, 0.13],
      [1.2, 0],
      [5.75, 0],
      [6.05, 0.09],
      [6.5, 0],
    ),
    faceY: reading * 7,
    lookX:
      track(time, [0, 0], [0.25, 1], [0.95, 1], [1.25, 0]) +
      reading * (line * 1.7 - 0.85),
    lookY: track(time, [0, 0], [0.25, 0.8], [1.2, 1], [4.9, 1], [5.15, 0]),
    // Lids half down over the page.
    blink: Math.max(reading * 0.22, during(time, 3.62, 3.86, 0.08)),
    happy: during(time, 5.05, 5.75, 0.12),
    earLeft: reading * 0.05 + surprise * 0.24 - flip * 0.06,
    earRight: reading * -0.05 - surprise * 0.24 + flip * 0.06,
    blush: 0.6 + surprise * 0.3,
    book: held,
    bookY: 262 - held * 12,
    page,
    feetApart: held * 16,
    footLeft: held * -4,
    footRight: held * -4,
    pawLeftX: REST.pawLeftX + held * 34,
    pawLeftY: REST.pawLeftY + held * 22,
    pawLeftTurn: REST.pawLeftTurn + held * 0.35,
    pawRightX:
      REST.pawRightX -
      held * 34 -
      flip * 46 +
      track(time, [0.4, 0], [0.8, 26], [1.1, 0]),
    pawRightY:
      REST.pawRightY +
      held * 22 -
      flip * 26 +
      track(time, [0.4, 0], [0.8, 34], [1.1, 0]),
    pawRightTurn: REST.pawRightTurn - held * 0.35,
  });
}

function garden(time: number): Pose {
  const settled = track(time, [0.2, 0], [0.9, 1], [5.4, 1], [6, 0]);
  const breeze = wave(time, 0.38, settled);
  const sniff = during(time, 1.1, 2.1, 0.15);
  return pose({
    // Settles low, sniffs the air, follows a leaf, then just listens.
    squash:
      track(
        time,
        [0, 1],
        [0.35, 1.04],
        [0.9, 0.84],
        [5.4, 0.85],
        [5.8, 1.03],
        [6, 1],
      ) +
      breeze * 0.012,
    lean: breeze * 0.022,
    turn: track(
      time,
      [0, 0],
      [0.9, -0.3],
      [2.2, -0.5],
      [3.3, 0.7],
      [3.8, 0],
      [6, 0],
    ),
    lookX: track(time, [0, 0], [2, -1], [3.3, 1], [3.7, 0]),
    lookY: track(time, [0, 0], [1, -0.7], [3.3, -0.4], [3.7, 0]),
    faceY: settled * 8 + sniff * (wave(time, 3.4, 3.4) - 5),
    happy: track(time, [3.7, 0], [3.95, 1], [5.3, 1], [5.55, 0]),
    earLeft: settled * -0.16 + breeze * 0.2,
    earRight: settled * 0.12 + breeze * 0.2,
    pawLeftX: REST.pawLeftX + settled * 48,
    pawLeftY: REST.pawLeftY + settled * 28,
    pawLeftTurn: REST.pawLeftTurn - settled * 0.9,
    pawRightX: REST.pawRightX - settled * 48,
    pawRightY: REST.pawRightY + settled * 28,
    pawRightTurn: REST.pawRightTurn + settled * 0.9,
    feetApart: settled * 12,
    blush: 0.6 + settled * 0.2,
    scarfSway: breeze * 0.16,
    leaves: progress(time, 1.5, 5.6),
  });
}

function craft(time: number): Pose {
  const work = track(time, [0.1, 0], [0.55, 1], [2.5, 1], [2.85, 0]);
  const dab = during(time, 0.6, 2.4, 0.15) * Math.abs(wave(time, 1.1, 1));
  const admire = during(time, 2.55, 3.4, 0.18);
  return pose({
    // Leans over the table, makes careful strokes, sits back to admire them.
    squash:
      track(
        time,
        [0, 1],
        [0.3, 1.04],
        [0.6, 0.95],
        [2.5, 0.95],
        [2.8, 1.05],
        [3.5, 1],
      ) -
      dab * 0.012,
    lean: work * 0.075 + dab * 0.012,
    turn: work * 0.85,
    lookX: work * 0.8,
    lookY: work * 0.9,
    faceY: work * 5,
    happy: admire,
    earLeft: work * 0.1 + dab * 0.05,
    earRight: work * 0.16 + dab * 0.05,
    tool: track(time, [0.1, 0], [0.4, 1], [2.55, 1], [2.8, 0]),
    toolX: 296 + wave(time, 0.55, 12) * work,
    toolY: 158 + dab * 14,
    toolTurn: -0.5 + wave(time, 0.55, 0.12),
    pawRightX: REST.pawRightX + work * (20 + wave(time, 0.55, 12)),
    pawRightY: REST.pawRightY + work * (-78 + dab * 14),
    pawRightTurn: REST.pawRightTurn + work * 0.5,
    pawLeftX: REST.pawLeftX + work * 60,
    pawLeftY: REST.pawLeftY + work * 4,
    blush: 0.6 + admire * 0.4,
    stars: progress(time, 2.5, 3.5),
  });
}

function hello(time: number): Pose {
  const up = track(time, [0.2, 0], [0.5, 1], [1.7, 1], [2, 0]);
  return pose({
    squash: track(time, [0, 1], [0.2, 0.9], [0.45, 1.08], [0.7, 1], [2.1, 1]),
    dy: track(time, [0.2, 0], [0.4, -20], [0.62, 0]),
    lean: up * -0.035,
    happy: during(time, 0.35, 1.6, 0.15),
    earLeft: up * 0.14 + up * wave(time, 2, 0.05),
    earRight: up * -0.14 + up * wave(time, 2, 0.05),
    pawLeftX: REST.pawLeftX - up * 16,
    pawLeftY: REST.pawLeftY - up * 88,
    pawLeftTurn: up * (-0.35 + wave(time, 1.9, 0.38)),
    blush: 0.6 + up * 0.3,
  });
}

function proud(time: number): Pose {
  const look = during(time, 0.1, 0.95, 0.2);
  const chest = track(time, [0.9, 0], [1.2, 1], [2, 1], [2.3, 0]);
  return pose({
    squash: 1 - look * 0.05 + chest * 0.06,
    faceY: look * 10 - chest * 5,
    lookY: look,
    turn: look * -0.25 + chest * wave(time, 0.9, 0.35),
    happy: chest,
    earLeft: look * -0.12 + chest * 0.12,
    earRight: look * 0.12 - chest * 0.12,
    pawLeftX: REST.pawLeftX + look * 56,
    pawLeftY: REST.pawLeftY - look * 4,
    pawRightX: REST.pawRightX - look * 56,
    pawRightY: REST.pawRightY - look * 4,
    scarfSway: chest * wave(time, 0.9, 0.14),
    blush: 0.6 + chest * 0.4,
    stars: progress(time, 1, 2.2),
  });
}

/** A waddle; the caller moves the character and picks the direction. */
export function walkPose(time: number, direction: number): Pose {
  const step = wave(time, 1.55, 1);
  const lift = Math.abs(wave(time, 1.55, 1));
  return pose({
    dy: lift * -7,
    lean: step * 0.06 + direction * 0.03,
    squash: 1.015 - (1 - lift) * 0.045,
    turn: direction * 0.9,
    lookX: direction * 0.7,
    footLeft: Math.max(0, step) * 24,
    footRight: Math.max(0, -step) * 24,
    earLeft: -direction * 0.16 + step * 0.07,
    earRight: -direction * 0.16 + step * 0.07,
    pawLeftY: NEUTRAL.pawLeftY - step * 9,
    pawRightY: NEUTRAL.pawRightY + step * 9,
    scarfSway: -direction * 0.16 + step * 0.08,
  });
}

export const CLIPS = {
  idle: { seconds: Infinity, still: 0, sample: idle },
  hello: { seconds: 2.1, still: 1.05, sample: hello },
  pet: { seconds: 2.4, still: 1.1, sample: pet },
  feed: { seconds: 3.3, still: 0.8, sample: feed },
  full: { seconds: 2, still: 0.75, sample: full },
  wash: { seconds: 3.1, still: 1.3, sample: wash },
  rest: { seconds: 5, still: 3, sample: rest },
  read: { seconds: 6.5, still: 3.2, sample: read },
  garden: { seconds: 6, still: 4.4, sample: garden },
  craft: { seconds: 3.5, still: 1.6, sample: craft },
  proud: { seconds: 2.3, still: 1.5, sample: proud },
} as const satisfies Record<string, Clip>;
export type ClipId = keyof typeof CLIPS;
