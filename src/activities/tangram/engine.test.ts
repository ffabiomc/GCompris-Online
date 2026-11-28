// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { initialPieces, snap, snapRotation, solved, type TanLevel } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
const load = (id: string): TanLevel[] =>
  fs.readdirSync(path.join(dir, id, "levels")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, id, "levels", f), "utf8")).data[0]);

describe("tangram", () => {
  it("every level is solved by its own targets, not by its start", () => {
    for (const id of ["tangram", "baby_tangram"]) {
      const levels = load(id);
      expect(levels.length).toBeGreaterThan(8);
      for (const l of levels) {
        expect(solved(l, initialPieces(l)), `${id} ${l.name} start`).toBe(false);
        const user = l.pieces.map((p) => ({ x: p.x, y: p.y, rotation: p.rotation, mirror: Boolean(p.flipping) }));
        expect(solved(l, user), `${id} ${l.name}`).toBe(true);
        for (const p of l.pieces) {
          expect(fs.existsSync(path.join(dir, id, "resource", p.img)), p.img).toBe(true);
          expect(fs.existsSync(path.join(dir, id, "resource", `m-${p.img}`)), `m-${p.img}`).toBe(true);
        }
        if (l.bg) expect(fs.existsSync(path.join(dir, id, "resource", l.bg)), l.bg).toBe(true);
      }
    }
  });

  it("snaps positions and rotations", () => {
    const l = load("tangram")[0];
    const p = l.pieces[0];
    expect(snap(l, p.x + 0.03, p.y - 0.02)).toEqual([p.x, p.y]);
    expect(snap(l, 5, 5)).toEqual([5, 5]);
    expect(snapRotation(50)).toBe(45);
    expect(snapRotation(-30)).toBe(-45);
    expect(snapRotation(380)).toBe(360);
  });
});
