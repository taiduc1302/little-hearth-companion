import { describe, expect, it } from "vitest";
import type { Corner } from "../src/domain";
import {
  advancePet,
  holdsBook,
  leanInto,
  newPet,
  PATIENCE_SECONDS,
  petPose,
  react,
  SPOTS,
  stillPose,
  type PetState,
} from "../src/pet/behavior";
import { CLIPS, walkPose, type ClipId } from "../src/pet/clips";
import { PARTS, partSvg, type PartId } from "../src/pet/parts";
import { layout, NEUTRAL, type Pose } from "../src/pet/pose";

const FRAME = 1 / 60;
const ids = Object.keys(CLIPS) as ClipId[];
const fields = Object.keys(NEUTRAL) as (keyof Pose)[];
const lengthOf = (id: ClipId) => (id === "idle" ? 22 : CLIPS[id].seconds);
function live(
  pet: PetState,
  seconds: number,
  corner: Corner = "bare",
  options: { habit?: boolean; reduced?: boolean } = {},
  each: (pet: PetState) => void = () => {},
) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    pet = advancePet(pet, FRAME, { corner, ...options });
    each(pet);
  }
  return pet;
}
const calm = () => live(newPet(), 3);

describe("clips", () => {
  it.each(ids)("%s starts and ends calm, without jumps on the way", (id) => {
    const { sample } = CLIPS[id];
    // Big enough for the quick shake after a wash, far below a visible jump.
    const limit = (field: keyof Pose) => {
      if (/^(paw(Left|Right)|treat|sponge|tool|book)[XY]$/.test(field))
        return 16;
      // Distances in pixels; an eyelid may close within a few frames.
      if (/^(dy|faceY|foot|feet)/.test(field)) return 6;
      if (field === "blink") return 0.5;
      return 0.35;
    };
    let before = sample(0);
    for (let time = 0; time <= lengthOf(id); time += FRAME) {
      const pose = sample(time);
      for (const field of fields) {
        expect(Number.isFinite(pose[field]), `${field} at ${time}`).toBe(true);
        // The bite, a page and particle clocks change in steps on purpose.
        if (
          !/^(bite|page|crumbs|bubbles|hearts|sleepMarks|stars|leaves)$/.test(
            field,
          )
        )
          expect(
            Math.abs(pose[field] - before[field]),
            `${field} at ${time.toFixed(2)}`,
          ).toBeLessThan(limit(field));
      }
      before = pose;
    }
    if (id === "idle") return;
    for (const pose of [sample(0), sample(CLIPS[id].seconds)])
      for (const part of layout(pose, { scarf: false, tool: "pencils" }))
        expect(part.part).not.toMatch(/treat|sponge|book|pencil|foam|heart/);
  });

  it("shows clearly different pictures for the main actions", () => {
    const main = ids.filter((id) => id !== "idle");
    expect(main.length).toBeGreaterThanOrEqual(6);
    const seen = (id: ClipId) => {
      const pose = CLIPS[id].sample(CLIPS[id].still);
      return fields.map((field) => {
        const range = /[XY]$|^d[xy]$|^f(ace|oot|eet)/.test(field) ? 60 : 1;
        return (pose[field] - NEUTRAL[field]) / range;
      });
    };
    for (const a of ids)
      for (const b of main)
        if (a !== b) {
          const [one, two] = [seen(a), seen(b)];
          const gap = Math.hypot(...one.map((value, i) => value - two[i]));
          expect(gap, `${a} and ${b}`).toBeGreaterThan(0.5);
        }
  });

  it("draws every layer from the part list and keeps the scarf optional", () => {
    const used = new Set<PartId>();
    for (const id of ids)
      for (let time = 0; time < lengthOf(id); time += 0.05)
        for (const tool of ["pencils", "stamps"] as const)
          for (const item of layout(CLIPS[id].sample(time), {
            scarf: true,
            tool,
          }))
            used.add(item.part);
    expect([...used].sort()).toEqual(Object.keys(PARTS).sort());
    const plain = layout(NEUTRAL, { scarf: false }).map((item) => item.part);
    expect(plain.some((part) => part.startsWith("scarf"))).toBe(false);
    expect(partSvg("body")).toContain('viewBox="44 70 234 230"');
  });
});

describe("behaviour", () => {
  it("is repeatable: the same moments give the same pet", () => {
    const run = () => {
      let pet = react(calm(), "story", "reading", "reading");
      pet = live(pet, 2.3, "reading");
      return live(react(pet, "feed", "reading"), 20, "reading");
    };
    expect(run()).toEqual(run());
  });

  it("walks to the book, takes it from the floor, reads and puts it back", () => {
    let pet = react(calm(), "story", "reading", "reading");
    expect(pet.clip).toBe("walk");
    const held: boolean[] = [];
    pet = live(pet, 9, "reading", {}, (now) =>
      held.push(holdsBook(petPose(now))),
    );
    expect(held.filter((now, i) => i > 0 && now !== held[i - 1])).toHaveLength(
      2,
    );
    expect(held.at(-1)).toBe(false);
    expect(pet.at).toEqual(SPOTS.book);
    expect(pet.clip).toBe("idle");
  });

  it("rests on the mat in the garden and works at the bench", () => {
    let pet = react(calm(), "story", "meadow", "meadow");
    pet = live(pet, 3, "meadow");
    expect(pet).toMatchObject({ clip: "garden", at: SPOTS.mat });
    pet = react(pet, "motif", "meadow");
    pet = live(pet, 4, "meadow");
    expect(pet).toMatchObject({ clip: "craft", at: SPOTS.bench });
  });

  it("drops everything for the player without teleporting or queueing", () => {
    let pet = live(react(calm(), "story", "meadow", "meadow"), 0.5, "meadow");
    const middle = pet.at;
    expect(middle).not.toEqual(SPOTS.rug);
    const before = petPose(pet);
    pet = react(pet, "pet", "meadow");
    expect(pet).toMatchObject({ clip: "pet", at: middle, plan: [] });
    for (const field of fields)
      expect(petPose(pet)[field]).toBeCloseTo(before[field], 6);
    for (let i = 0; i < 50; i++)
      pet = live(react(pet, i % 2 ? "wash" : "feed", "meadow"), 0.05, "meadow");
    expect(pet.plan).toEqual([]);
    expect(pet.clip).toBe("wash");
    expect(live(pet, 4, "meadow").clip).toBe("idle");
  });

  it("visits the corner on its own, then returns and waits again", () => {
    const seen: string[] = [];
    const look = (now: PetState) => {
      if (seen.at(-1) !== now.clip) seen.push(now.clip);
    };
    const pet = live(calm(), PATIENCE_SECONDS + 14, "reading", {}, look);
    expect(seen).toEqual(["idle", "walk", "read", "walk", "idle"]);
    expect(pet.at).toEqual(SPOTS.rug);
    expect(pet.patience).toBeGreaterThan(0);
    const until = (habit: boolean) => {
      let now = calm();
      let seconds = 0;
      while (now.clip === "idle") {
        now = live(now, 0.1, "reading", { habit });
        seconds += 0.1;
      }
      return seconds;
    };
    expect(until(true)).toBeLessThan(until(false));
  });

  it("stays with the hand that is touching it", () => {
    let pet = calm();
    for (let i = 0; i < 20 * 60; i++)
      pet = advancePet(pet, FRAME, { corner: "reading", held: true });
    expect(pet).toMatchObject({ clip: "idle", at: SPOTS.rug });
  });

  it("does not replay the time a hidden tab was asleep", () => {
    const pet = calm();
    const after = advancePet(pet, 3600, { corner: "reading" });
    expect(after.time - pet.time).toBeLessThanOrEqual(0.1 + 1e-9);
    expect(after.clip).toBe("idle");
  });

  it("ignores effects that are not about the pet", () => {
    const pet = calm();
    for (const effect of [undefined, "motion", "something new"])
      expect(react(pet, effect, "reading")).toBe(pet);
  });

  it("leans towards the hand that strokes it", () => {
    const left = leanInto(NEUTRAL, { side: -1, strength: 1 });
    const right = leanInto(NEUTRAL, { side: 1, strength: 1 });
    expect(left.lean).toBeLessThan(0);
    expect(right.lean).toBeGreaterThan(0);
    expect(left.happy).toBe(1);
    expect(leanInto(NEUTRAL, { side: 1, strength: 0 })).toBe(NEUTRAL);
  });
});

describe("reduced motion", () => {
  it("never moves by itself: one still picture per behaviour", () => {
    for (const [effect, corner, story] of [
      ["feed", "bare"],
      ["pet", "bare"],
      ["wash", "bare"],
      ["rest", "bare"],
      ["story", "reading", "reading"],
      ["story", "meadow", "meadow"],
      ["finish", "bare"],
      ["scarf", "bare"],
    ] as const) {
      let pet = live(newPet(), 3, corner, { reduced: true });
      pet = advancePet(react(pet, effect, corner, story), FRAME, {
        corner,
        reduced: true,
      });
      // The picture appears at once, at the right place, and stays.
      expect(pet.clip, effect).not.toMatch(/walk|idle/);
      const pictures = new Set<string>();
      live(pet, 1.5, corner, { reduced: true }, (now) =>
        pictures.add(JSON.stringify([stillPose(now), now.at])),
      );
      expect(pictures.size, effect).toBe(1);
    }
  });

  it("does not wander off when nobody asks", () => {
    const start = live(newPet(), 3, "reading", { reduced: true });
    const later = live(start, 40, "reading", { reduced: true });
    expect(later.at).toEqual(start.at);
    expect(stillPose(later)).toEqual(stillPose(start));
  });

  it("stops a walk that is under way when the setting is switched on", () => {
    let pet = live(react(calm(), "story", "meadow", "meadow"), 0.3, "meadow");
    expect(pet.clip).toBe("walk");
    pet = advancePet(pet, FRAME, { corner: "meadow", reduced: true });
    expect(pet).toMatchObject({ clip: "garden", at: SPOTS.mat });
  });
});

it("walks facing the way it goes", () => {
  expect(walkPose(0.2, 1).turn).toBeGreaterThan(0);
  expect(walkPose(0.2, -1).turn).toBeLessThan(0);
});
