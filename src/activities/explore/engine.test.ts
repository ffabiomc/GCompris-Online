// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Exploration, levelOf, Quiz, stagesOf, type ExploreBoard } from "./engine";

describe("explore engine", () => {
  it("maps levels to boards and stages", () => {
    expect(levelOf(0, true)).toMatchObject({ board: 0, stage: "explore" });
    expect(levelOf(2, true)).toMatchObject({ board: 0, stage: "description" });
    expect(levelOf(3, false)).toMatchObject({ board: 1, stage: "description" });
  });

  it("needs every item explored, and answers in the asked order", () => {
    const e = new Exploration(2);
    e.visit(1);
    expect(e.done).toBe(false);
    e.visit(0);
    expect(e.done).toBe(true);
    const q = new Quiz(3);
    expect(q.answer((q.current + 1) % 3)).toBe(false);
    while (!q.done) expect(q.answer(q.current)).toBe(true);
  });

  it("has every image, sound and instruction for each board", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "explore");
    expect(own).toHaveLength(4);
    for (const a of own) {
      for (const [file] of a.boards) {
        const b: ExploreBoard = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
        expect(fs.existsSync(path.join(dir, b.backgroundImage)), b.backgroundImage).toBe(true);
        expect(b.instructions.length, file).toBe(stagesOf(a.options.audioQuestions).length);
        for (const it of b.tab) {
          for (const f of [it.image, it.image2, typeof it.audio === "string" ? it.audio : undefined]) {
            if (f) expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
          }
          if (a.options.audioQuestions) expect(it.audio, `${file}: ${it.title.en}`).toBeTruthy();
        }
      }
    }
  });
});
