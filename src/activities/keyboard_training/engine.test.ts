// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { letterOrder, withCase } from "./engine";

describe("keyboard training", () => {
  it("asks every letter of a level once", () => {
    const levels: { words: string[] }[] = JSON.parse(readFileSync("public/gcompris/activities/gletters/resource/default-pt_BR.json", "utf8")).levels;
    for (const l of levels) expect(letterOrder(l.words).sort()).toEqual([...l.words].sort());
    expect(withCase("é", true)).toBe("É");
  });
});
