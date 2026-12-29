import { expect, it } from "vitest";
import { SPOTS } from "../src/pet/behavior";
import {
  asksForPetting,
  hitsPet,
  isStroke,
  moveGesture,
  startGesture,
  type Point,
} from "../src/pet/gesture";

const at = SPOTS.rug;
const centre = { x: at.x, y: at.y - 120 };
const draw = (...points: Point[]) =>
  points
    .slice(1)
    .reduce((g, point) => moveGesture(g, point, at), startGesture(points[0]));

it("covers the visible body and follows the pet around the room", () => {
  expect(hitsPet(centre, at)).toBe(true);
  expect(hitsPet({ x: at.x - 45, y: at.y - 235 }, at)).toBe(true); // an ear
  expect(hitsPet({ x: at.x + 180, y: at.y - 100 }, at)).toBe(false);
  expect(hitsPet(centre, SPOTS.mat)).toBe(false);
  expect(hitsPet({ x: SPOTS.mat.x, y: SPOTS.mat.y - 100 }, SPOTS.mat)).toBe(
    true,
  );
});

it("takes a tap, even with a slightly shaky finger", () => {
  expect(asksForPetting(draw(centre), centre, at)).toBe(true);
  const shaky = { x: centre.x + 6, y: centre.y + 4 };
  expect(asksForPetting(draw(centre, shaky), shaky, at)).toBe(true);
});

it("takes a stroke once it is long enough, wherever it ends", () => {
  const path = [0, 25, 50, 25, 0].map((x) => ({
    x: centre.x + x,
    y: centre.y,
  }));
  const stroke = draw(...path);
  expect(isStroke(stroke)).toBe(true);
  expect(asksForPetting(stroke, { x: 5, y: 5 }, at)).toBe(true);
});

it("ignores a short slip and movement outside the pet", () => {
  const slip = { x: centre.x + 40, y: centre.y };
  expect(asksForPetting(draw(centre, slip), slip, at)).toBe(false);
  const away = [
    { x: 900, y: 100 },
    { x: 700, y: 100 },
    { x: 950, y: 100 },
  ];
  expect(isStroke(draw(centre, ...away))).toBe(false);
});
