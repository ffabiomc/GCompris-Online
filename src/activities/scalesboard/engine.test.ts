// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Scales, solvable, type ScalesLevel } from "./engine";

const level: ScalesLevel = {
  masses: [[1, "1"], [3, "3"], [5, "5"]],
  targets: [[2, "2"]],
  rightDrop: true,
};

describe("scales", () => {
  it("balances with masses on both sides", () => {
    const s = new Scales(level);
    expect(s.tilt).toBe(-1);
    expect(s.canCheck("")).toBe(false);
    s.move(1, "left");
    expect(s.tilt).toBe(1);
    expect(s.check("")).toBe(false);
    s.move(0, "right");
    expect(s.balanced).toBe(true);
    expect(s.check("")).toBe(true);
    expect(s.next()).toBe(false);
  });

  it("needs the right weight typed in question levels", () => {
    const s = new Scales({ ...level, targets: [[4, "4"]], rightDrop: false, question: { en: "Weight: %1" } });
    expect(s.move(0, "right")).toBe(false);
    s.move(0, "left");
    expect(s.check("4")).toBe(false); // not balanced yet
    s.move(1, "left");
    expect(s.check("5")).toBe(false);
    expect(s.check("4")).toBe(true);
  });

  it("every imported target can be balanced", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
    for (const id of ["scalesboard", "scalesboard_weight", "scalesboard_weight_avoirdupois"]) {
      const files = fs.readdirSync(path.join(dir, id, "levels"));
      expect(files.length).toBeGreaterThan(5);
      for (const f of files) {
        const data: ScalesLevel[] = JSON.parse(fs.readFileSync(path.join(dir, id, "levels", f), "utf8")).data;
        for (const l of data) {
          const bad = l.targets.filter(([t]) => !solvable(l.masses.map((m) => m[0]), t, Boolean(l.rightDrop)));
          // Only the known upstream mistake (see engine.ts), which is skipped.
          if (bad.length) expect([id, f, bad.map((b) => b[0])]).toEqual(["scalesboard", "6.json", [5]]);
          expect(new Scales(l).targets.length).toBe(l.targets.length - bad.length);
        }
      }
    }
  });
});
