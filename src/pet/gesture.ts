import type { Spot } from "./behavior";

/**
 * Tap or stroke on the character, without any browser types. One gesture asks
 * for petting at most once, when the finger lifts; a scroll or a short slip
 * asks for nothing. Points are in room units (1000 x 680).
 */
export type Point = { x: number; y: number };
export type Gesture = { last: Point; travelled: number };

const TAP_SLIP = 14;
const STROKE_LENGTH = 70;
/** Rapid taps are welcome to look at, but ask only this often. */
export const PET_PAUSE_MS = 1200;

/** An ellipse around the visible body and ears. */
export function hitsPet(point: Point, at: Spot): boolean {
  const x = (point.x - at.x) / (128 * at.scale);
  const y = (point.y - (at.y - 143 * at.scale)) / (162 * at.scale);
  return x * x + y * y <= 1;
}

export const startGesture = (point: Point): Gesture => ({
  last: point,
  travelled: 0,
});

/** Only movement over the character counts as stroking. */
export const moveGesture = (
  gesture: Gesture,
  point: Point,
  at: Spot,
): Gesture => ({
  last: point,
  travelled:
    gesture.travelled +
    (hitsPet(point, at)
      ? Math.hypot(point.x - gesture.last.x, point.y - gesture.last.y)
      : 0),
});

export const isStroke = (gesture: Gesture) =>
  gesture.travelled >= STROKE_LENGTH;

export const asksForPetting = (gesture: Gesture, end: Point, at: Spot) =>
  isStroke(gesture) || (gesture.travelled <= TAP_SLIP && hitsPet(end, at));
