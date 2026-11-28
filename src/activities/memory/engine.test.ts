// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildCards, generate, MemoryGame, voiceText, type MemoryLevel } from "./engine";

describe("memory engine", () => {
  it("generates arithmetic tables with unique results", () => {
    for (const g of ["getAddTable", "getMinusTable", "getMultTable", "getDivTable", "getAddMinusTable", "getMultDivTable", "getAddMinusMultDivTable"]) {
      for (let t = 1; t <= 10; t++) {
        const rows = generate({ generator: g, table: t });
        expect(rows.length).toBeGreaterThanOrEqual(10);
        expect(new Set(rows.map((r) => r[1])).size).toBe(rows.length);
        for (const [op, result] of rows) {
          const expr = op.replace("−", "-").replace("×", "*").replace("÷", "/");
          expect(Function(`return ${expr}`)(), `${g}(${t}): ${op}`).toBe(result);
        }
      }
    }
  });

  it("builds pairs of cards for the grid", () => {
    const level: MemoryLevel = { columns: 3, rows: 2, images: [["a", "a"], ["b", "b"], ["c", "c"], ["d", "d"]] };
    const cards = buildCards(level);
    expect(cards).toHaveLength(6);
    const codes = cards.map((c) => c.matchCode).sort();
    expect(codes).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("scores pairs and switches turns against Tux", () => {
    const cards = buildCards({ columns: 2, rows: 2, images: [["a", "a"], ["b", "b"]] });
    const game = new MemoryGame(cards, "tux");
    const pair = (code: number) => cards.map((c, i) => (c.matchCode === code ? i : -1)).filter((i) => i >= 0);
    const [a0, a1] = pair(0);
    const [b0] = pair(1);
    game.select(a0);
    game.select(b0);
    expect(game.resolve()).toMatchObject({ match: false, turn: 1 });
    // Tux, playing well, remembers nothing yet matching; picks a face-down card.
    expect(game.found.every((f) => !f)).toBe(true);
    game.select(a0);
    game.select(a1);
    expect(game.resolve()).toMatchObject({ match: true, turn: 1, done: false });
    expect(game.scores).toEqual([0, 1]);
  });

  it("lets Tux use cards he has seen", () => {
    const cards = buildCards({ columns: 2, rows: 2, images: [["a", "a"], ["b", "b"]] });
    const game = new MemoryGame(cards, "tux");
    const [a0, a1] = cards.map((c, i) => (c.matchCode === 0 ? i : -1)).filter((i) => i >= 0);
    game.shown[a0] = game.shown[a1] = true;
    expect([a0, a1]).toContain(game.tuxChoice(5, 6, () => 0));
  });

  it("decodes voice names for speech synthesis", () => {
    expect(voiceText("alphabet/U0031")).toBe("1");
    expect(voiceText("alphabet/U0061")).toBe("a");
    expect(voiceText("alphabet/12")).toBe("12");
  });

  it("can build every imported level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "memory");
    expect(own).toHaveLength(22);
    for (const a of own) {
      for (const l of a.levels) {
        const file = JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8"));
        for (const level of file.data as MemoryLevel[]) {
          const cards = buildCards(level);
          expect(cards.length, `${a.id}/${l.id}`).toBe(level.rows * level.columns);
          for (const c of cards) {
            for (const src of [c.face.image, typeof c.face.sound === "string" ? c.face.sound : "", ...c.face.repeater.map((r) => r.itemSource)]) {
              if (src) expect(fs.existsSync(path.join(dir, src)), `${a.id}/${l.id}: ${src}`).toBe(true);
            }
          }
        }
      }
    }
  });
});
