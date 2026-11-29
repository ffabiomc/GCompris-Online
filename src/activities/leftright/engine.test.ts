// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { isLeft, levelHands, LEVELS } from "./engine";

describe("leftright", () => {
  it("shows every image in every rotation of the level", () => {
    expect(LEVELS).toHaveLength(6);
    expect(levelHands(0)).toHaveLength(4);
    expect(levelHands(1)).toHaveLength(8);
    const hands = levelHands(4);
    expect(hands.filter(isLeft)).toHaveLength(4);
    expect(new Set(hands.map((h) => `${h.image}${h.rotation}`)).size).toBe(8);
  });
});
