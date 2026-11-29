// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { melodyFor } from "./engine";

describe("melody", () => {
  it("plays longer and faster melodies on more bars", () => {
    const first = melodyFor(0);
    expect(first.notes).toHaveLength(3);
    expect(first.notes.every((n) => n < 2)).toBe(true);
    expect(first.interval).toBe(1100);
    const last = melodyFor(9);
    expect(last.notes).toHaveLength(12);
    expect(last.notes.every((n) => n < 4)).toBe(true);
    expect(last.interval).toBe(700);
  });
});
