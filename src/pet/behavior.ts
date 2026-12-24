import type { Corner, Story } from "../domain";
import { CLIPS, walkPose, type ClipId } from "./clips";
import { mix, NEUTRAL, type Pose } from "./pose";

/**
 * What the character does and where, as plain data moved on by `advancePet`.
 * It reads the game but never writes to it: finishing a clip rewards nothing.
 */
export type Spot = { x: number; y: number; scale: number };
/** Floor points of the 1000 x 680 room. */
export const SPOTS = {
  rug: { x: 500, y: 541, scale: 0.86 },
  book: { x: 566, y: 546, scale: 0.87 },
  mat: { x: 304, y: 474, scale: 0.78 },
  bench: { x: 724, y: 522, scale: 0.78 },
} as const satisfies Record<string, Spot>;
export type SpotId = keyof typeof SPOTS;
const CORNER_SPOT = { bare: "rug", reading: "book", meadow: "mat" } as const;
const CORNER_CLIP = {
  bare: "idle",
  reading: "read",
  meadow: "garden",
} as const;

type Step = { clip: ClipId; spot?: SpotId };
export type PetState = {
  clip: ClipId | "walk";
  /** Seconds since the current clip or walk began. */
  time: number;
  /** Where the character stands now. */
  at: Spot;
  walk?: { from: Spot; to: Spot; seconds: number };
  /** What follows; an interruption replaces the whole plan. */
  plan: Step[];
  /** Seconds left before the character finds something to do itself. */
  patience: number;
  /** The pose at the moment of the last change, to blend from. */
  before: Pose;
  blend: number;
};

const WALK_SPEED = 190;
const BLEND_SECONDS = 0.22;
/** Long enough to stay calm, short enough to be seen in a short visit. */
export const PATIENCE_SECONDS = 9;

export const newPet = (): PetState => ({
  clip: "hello",
  time: 0,
  at: SPOTS.rug,
  plan: [],
  patience: PATIENCE_SECONDS,
  before: NEUTRAL,
  blend: 1,
});

function begin(pet: PetState, plan: Step[]): PetState {
  const [next = { clip: "idle" as const, spot: undefined }, ...rest] = plan;
  const base = {
    ...pet,
    time: 0,
    before: petPose(pet),
    blend: 0,
    patience: PATIENCE_SECONDS,
  };
  const to = next.spot && SPOTS[next.spot];
  const distance = to ? Math.hypot(to.x - pet.at.x, to.y - pet.at.y) : 0;
  if (to && distance > 4)
    return {
      ...base,
      clip: "walk",
      walk: {
        from: pet.at,
        to,
        seconds: Math.max(0.6, distance / WALK_SPEED),
      },
      plan: [{ clip: next.clip }, ...rest],
    };
  return { ...base, clip: next.clip, walk: undefined, plan: rest };
}

/** The answer to something the player did. Unknown effects change nothing. */
export function react(
  pet: PetState,
  effect: string | undefined,
  corner: Corner,
  story?: Story,
): PetState {
  switch (effect) {
    case "feed":
    case "full":
    case "pet":
    case "wash":
    case "rest":
      return begin(pet, [{ clip: effect }]);
    case "story":
      return story
        ? begin(pet, [{ clip: CORNER_CLIP[story], spot: CORNER_SPOT[story] }])
        : pet;
    case "corner":
      return begin(pet, [
        { clip: CORNER_CLIP[corner], spot: CORNER_SPOT[corner] },
      ]);
    case "motif":
    case "color":
    case "finish":
      return begin(pet, [{ clip: "craft", spot: "bench" }]);
    case "seat":
    case "tool":
    case "create":
      return begin(pet, [{ clip: "idle", spot: "bench" }]);
    case "cancel":
      return begin(pet, [{ clip: "idle", spot: "rug" }]);
    case "scarf":
      return begin(pet, [{ clip: "proud" }]);
    case "name":
      return begin(pet, [{ clip: "hello" }]);
    default:
      return pet;
  }
}

/** With nobody asking, visits the current corner, then returns to the rug. */
const ownIdea = (pet: PetState, corner: Corner): PetState =>
  begin(pet, [
    { clip: CORNER_CLIP[corner], spot: CORNER_SPOT[corner] },
    { clip: "idle", spot: "rug" },
  ]);

type Surroundings = {
  corner: Corner;
  /** A pet used to this corner goes there on its own more often. */
  habit?: boolean;
  reduced?: boolean;
  /** Someone is touching the pet, so it does not wander off. */
  held?: boolean;
};

export function advancePet(
  pet: PetState,
  seconds: number,
  { corner, habit = false, reduced = false, held = false }: Surroundings,
): PetState {
  // A tab that slept for an hour must not replay an hour of life.
  const step = Math.min(0.1, Math.max(0, seconds));
  const time = pet.time + step;
  const next = {
    ...pet,
    time,
    blend: Math.min(1, pet.blend + step / BLEND_SECONDS),
  };
  if (reduced) {
    // Pictures change only when the player does something.
    if (pet.walk) return settle(next);
    const done = pet.clip !== "walk" && time >= CLIPS[pet.clip].seconds;
    return done ? settle(begin(next, [])) : next;
  }
  if (pet.walk) {
    const { from, to, seconds: length } = pet.walk;
    const part = Math.min(1, time / length);
    next.at = {
      x: from.x + (to.x - from.x) * part,
      y: from.y + (to.y - from.y) * part,
      scale: from.scale + (to.scale - from.scale) * part,
    };
    return part < 1 ? next : begin({ ...next, at: to }, pet.plan);
  }
  if (pet.clip === "idle") {
    next.patience = held
      ? PATIENCE_SECONDS
      : pet.patience - step * (habit ? 1.8 : 1);
    if (pet.plan.length > 0 && time > 0.5) return begin(next, pet.plan);
    return next.patience > 0 ? next : ownIdea(next, corner);
  }
  if (pet.clip !== "walk" && time >= CLIPS[pet.clip].seconds)
    return begin(next, pet.plan);
  return next;
}

/** Skips every movement: the pet is simply where the action happens. */
export function settle(pet: PetState): PetState {
  let state = pet;
  while (state.walk) state = begin({ ...state, at: state.walk.to }, state.plan);
  return { ...state, blend: 1 };
}

export function petPose(pet: PetState): Pose {
  const pose =
    pet.clip === "walk"
      ? walkPose(pet.time, pet.walk && pet.walk.to.x < pet.walk.from.x ? -1 : 1)
      : CLIPS[pet.clip].sample(pet.time);
  return mix(pet.before, pose, pet.blend * pet.blend * (3 - 2 * pet.blend));
}

/** One clear picture per behaviour for reduced motion. */
export const stillPose = (pet: PetState): Pose =>
  pet.clip === "walk" ? NEUTRAL : CLIPS[pet.clip].sample(CLIPS[pet.clip].still);

export type Touch = { side: number; strength: number };
/** Leans into a hand that is stroking right now, whatever else is going on. */
export const leanInto = (pose: Pose, { side, strength }: Touch): Pose =>
  strength <= 0
    ? pose
    : mix(
        pose,
        {
          ...pose,
          squash: 0.95,
          lean: side * 0.1,
          turn: side * 0.4,
          faceY: -5,
          happy: 1,
          sleepy: 0,
          earLeft: -0.45 + side * 0.1,
          earRight: 0.45 + side * 0.1,
          blush: 1,
        },
        strength,
      );

/** While the pet holds the book, it is not on the floor. */
export const holdsBook = (pose: Pose) => pose.book > 0.05;
