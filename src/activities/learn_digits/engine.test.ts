// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { evaluateQuestion, LearnDigitsRound, type LearnDigitsDataset } from "./engine";

describe("learn_digits engine", () => {
  it("evaluates digits and simple operations without eval", () => {
    expect(evaluateQuestion("7")).toBe(7);
    expect(evaluateQuestion("2 + 3")).toBe(5);
    expect(evaluateQuestion("7 - 4")).toBe(3);
    expect(() => evaluateQuestion("alert(1)")).toThrow();
  });

  it("removes solved questions and keeps wrong ones", () => {
    const round = new LearnDigitsRound({ questionsArray: ["1", "2"], circlesModel: 3, randomOrder: false });
    expect(round.question).toBe(1);
    expect(round.submit(2)).toBe(false);
    expect(round.question).toBe(1);
    expect(round.submit(1)).toBe(true);
    round.pick();
    expect(round.question).toBe(2);
    expect(round.submit(2)).toBe(true);
    expect(round.done).toBe(true);
  });

  it("only asks answerable questions in every imported level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "learn_digits");
    expect(own.map((a: { id: string }) => a.id)).toEqual(["learn_digits", "learn_additions", "learn_subtractions"]);
    for (const a of own) {
      for (const l of a.levels) {
        const file = JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8"));
        for (const ds of file.data as LearnDigitsDataset[]) {
          for (const q of ds.questionsArray) {
            const v = evaluateQuestion(q);
            expect(v, `${a.id}/${l.id}: ${q}`).toBeGreaterThanOrEqual(0);
            expect(v, `${a.id}/${l.id}: ${q} needs more circles`).toBeLessThanOrEqual(ds.circlesModel);
            if (!a.options.operationMode) expect(fs.existsSync(path.join(dir, `activities/learn_digits/resource/dots-${q}.svg`))).toBe(true);
          }
        }
      }
    }
  });
});
