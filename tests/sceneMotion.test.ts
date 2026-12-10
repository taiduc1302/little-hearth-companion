import { describe, expect, it } from "vitest";
import { feedTreatY } from "../src/sceneMotion";

describe("reduced motion scene positions", () => {
  it("keeps feed treats stationary when motion is reduced", () => {
    expect(feedTreatY(0, 1, 0, true)).toBe(feedTreatY(1.7, 1, 50, true));
  });

  it("animates feed treats when motion is enabled", () => {
    expect(feedTreatY(0, 1, 0, false)).not.toBe(feedTreatY(1.7, 1, 0, false));
  });
});
