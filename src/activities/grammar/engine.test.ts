// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { analyze, check, exercisesOf, goalOf, pieces, usableLevels, type GrammarData } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
const load = (mode: string, lang: string): GrammarData => JSON.parse(fs.readFileSync(path.join(dir, `grammar${mode}/resource/grammar${mode}-${lang}.json`), "utf8"));

describe("grammar", () => {
  it("splits sentences into words, boxes and punctuation", () => {
    const syntax = ["dtm", "nou", "vrb", "adj"];
    const p = analyze({ sentence: "The cat is happy.", answer: "dtm nou vrb adj" }, syntax);
    expect(p.words).toEqual(["The", "cat", "is", "happy"]);
    const ps = pieces(p, ["dtm", "nou"]);
    expect(ps.map((x) => x.text)).toEqual(["The", " ", "cat", " ", "is", " ", "happy", "."]);
    expect(ps[0].boxes).toEqual(["dtm"]);
    expect(ps[4].boxes).toEqual(["_"]);
    const answer = ps.map((x) => x.boxes.map((b) => b));
    expect(check(ps, answer)).toBe(true);
    answer[4] = ["dtm"];
    expect(check(ps, answer)).toBe(false);
    // A quote ends a word (French "l'"), as upstream.
    expect(analyze({ sentence: "l'arbre", answer: "dtm nou" }, syntax).words).toEqual(["l'", "arbre"]);
    // Parentheses group words; merged classes give two boxes.
    const q = analyze({ sentence: "(Ice cream) is cold", answer: "nou vrb+adv adj" }, [...syntax, "adv"]);
    expect(q.words).toEqual(["Ice cream", "is", "cold"]);
    expect(pieces(q, ["vrb"])[2].boxes).toEqual(["vrb", "_"]);
  });

  it("every language file has playable levels", () => {
    for (const mode of ["_analysis", "_classes"]) {
      const langs = fs.readdirSync(path.join(dir, `grammar${mode}/resource`)).filter((f) => f.endsWith(".json"));
      expect(langs.length).toBeGreaterThan(10);
      for (const f of langs) {
        const data = load(mode, f.slice(`grammar${mode}-`.length, -5));
        const levels = usableLevels(data, mode === "_classes");
        expect(levels.length, f).toBeGreaterThan(0);
        for (const l of levels) {
          const ex = exercisesOf(data, l, mode === "_classes");
          expect(ex.length).toBeGreaterThan(0);
          const syntax = data.syntax.map((s) => s.code);
          for (const e of ex) {
            const ps = pieces(analyze(e, syntax), goalOf(data, l, mode === "_classes"));
            expect(check(ps, ps.map((p) => p.boxes)), `${f}: ${e.sentence}`).toBe(true);
          }
        }
      }
    }
  });
});
