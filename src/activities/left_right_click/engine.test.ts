// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { goodClick, LEVEL_CARDS, levelCards } from "./engine";

describe("left right click", () => {
  it("shows as many animals as the level asks for", () => {
    for (let l = 0; l < 3; l++) expect(levelCards(l).filter((c) => c).length).toBe(LEVEL_CARDS[l]);
  });

  it("left click for the fish, right click for the monkey", () => {
    expect(goodClick("fish", 0)).toBe(true);
    expect(goodClick("fish", 2)).toBe(false);
    expect(goodClick("monkey", 2)).toBe(true);
    expect(goodClick("monkey", 0)).toBe(false);
  });
});
