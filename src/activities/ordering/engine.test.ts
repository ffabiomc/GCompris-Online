// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkOrder, generate, prepareLevels, type OrderingMode, type RawOrderingLevel } from "./engine";

const en = (t?: Record<string, string>) => t?.en ?? "";
const ptBR = (t?: Record<string, string>) => t?.pt_BR ?? t?.en ?? "";

describe("ordering engine", () => {
  it("splits sentences into one level each", () => {
    const levels = prepareLevels([{ sentences: { en: "The|dog|barks.\nThe|house|is|red." } }], "sentences", en);
    expect(levels.map((l) => l.values)).toEqual([["The", "dog", "barks."], ["The", "house", "is", "red."]]);
  });

  it("orders random letters by the dataset alphabet, not by Unicode", () => {
    const [level] = prepareLevels([{ mode: "ascending", random: true, numberOfElementsToOrder: 3, string: { en: "c|a|b" } }], "alphabets", en);
    for (let i = 0; i < 20; i++) expect(generate(level, "alphabets").expected).toEqual(["c", "a", "b"]);
  });

  it("generates unique random numbers in range, descending when asked", () => {
    const [level] = prepareLevels([{ mode: "descending", random: true, minNumber: 2, maxNumber: 10, numberOfElementsToOrder: 5 }], "numbers", en);
    for (let i = 0; i < 50; i++) {
      const { expected, shuffled } = generate(level, "numbers");
      const n = expected.map(Number);
      expect(new Set(n).size).toBe(5);
      expect(n).toEqual([...n].sort((a, b) => b - a));
      expect(Math.min(...n)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...n)).toBeLessThanOrEqual(10);
      expect([...shuffled].sort()).toEqual([...expected].sort());
    }
  });

  it("marks right and wrong positions", () => {
    expect(checkOrder(["1", "3", "2"], ["1", "2", "3"])).toEqual([true, false, false]);
  });

  it("prepares every imported level in English and Brazilian Portuguese", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "ordering");
    expect(own.map((a: { id: string }) => a.id).sort()).toEqual(["ordering_alphabets", "ordering_chronology", "ordering_numbers", "ordering_sentences"]);
    for (const a of own) {
      const raw: RawOrderingLevel[] = a.levels.flatMap((l: { file: string }) => JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data);
      for (const tr of [en, ptBR]) {
        const levels = prepareLevels(raw, a.options.mode as OrderingMode, tr);
        expect(levels.length).toBeGreaterThan(0);
        for (const l of levels) {
          const { expected } = generate(l, a.options.mode);
          expect(expected.length, `${a.id}: ${l.values.join("|")}`).toBeGreaterThan(1);
        }
      }
    }
  });
});
