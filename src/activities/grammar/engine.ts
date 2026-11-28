// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/grammar_analysis/grammar_analysis.js (no
// DOM). grammar_analysis asks for several classes per sentence;
// grammar_classes only for the first class of the level's goal.

import { shuffle } from "../../core/core";

// Punctuation of all writing systems, as upstream.
const PUNCTUATION = /,|\.|:|!|¡|;|\?|¿|"|«|»|“|”|„|؟|،|。|，|：|？|！|>|<|&|#|=|-|–|\/|\*/g;

export interface GrammarData {
  levels: { objective: string; difficulty: string; exercise: string; goal: string }[];
  dataset: Record<string, { sentence: string; answer: string }[]>;
  syntax: { code: string; wordClass: string; image: string }[];
}

export interface Parsed {
  cleaned: string;
  words: string[];
  classes: string[];
  indexes: number[];
  errors: string;
}

/** A piece of the sentence: a word (with its boxes) or the text between words. */
export interface Piece {
  text: string;
  /** One expected code per box ("_" = must stay empty); none for spaces and punctuation. */
  boxes: string[];
}

export function analyze(exercise: { sentence: string; answer: string }, syntax: string[]): Parsed {
  const sentence = exercise.sentence.replace(/\s+/, " ").trim();
  const answer = exercise.answer.replace(/\s+/, " ").trim();
  const cleaned = sentence.replace(/\(|\)/g, "");
  const classes = answer.replace(/  +/g, " ").split(/ /);
  let tmp = sentence;
  const parentheses = tmp.match(/\([^()]+\)/g);
  tmp = tmp.replace(PUNCTUATION, " ").replace(/ +/g, " ").trim();
  tmp = tmp.replace(/\([^()]+\)/g, "\t");
  tmp = tmp.replace(/(['’])/g, "$1 ");
  const words = tmp.split(/ /);
  if (parentheses) {
    let k = 0;
    for (let i = 0; i < words.length; i++) if (words[i] === "\t") words[i] = parentheses[k++].replace(/\(|\)/g, "");
  }
  const indexes: number[] = [];
  let pos = 0;
  for (const w of words) {
    const p = cleaned.indexOf(w, pos);
    indexes.push(p);
    pos = p + w.length;
  }
  let errors = "";
  if (words.length !== classes.length) errors += `${words.length} classes expected, ${classes.length} found. `;
  for (const c of classes.slice(0, words.length)) for (const code of c.split("+")) if (!syntax.includes(code)) errors += `Unknown code: ${code}. `;
  return { cleaned, words, classes, indexes, errors };
}

export function goalOf(data: GrammarData, level: number, classesMode: boolean): string[] {
  const goal = data.levels[level].goal.split(/ /);
  return classesMode ? goal.slice(0, 1) : goal;
}

/** checkExercise upstream: at least one class of the goal is in the sentence. */
export function useful(parsed: Parsed, goal: string[]): boolean {
  if (parsed.errors) return false;
  const used = parsed.classes.flatMap((c) => c.split("+"));
  return goal.some((g) => used.includes(g));
}

/** checkLevels upstream: levels without any usable sentence are removed. */
export function usableLevels(data: GrammarData, classesMode: boolean): number[] {
  const syntax = data.syntax.map((s) => s.code);
  return data.levels.flatMap((l, i) => {
    const ex = data.dataset[l.exercise];
    if (!ex) return [];
    const goal = goalOf(data, i, classesMode);
    return ex.some((e) => useful(analyze(e, syntax), goal)) ? [i] : [];
  });
}

export function exercisesOf(data: GrammarData, level: number, classesMode: boolean, rand: () => number = Math.random) {
  const syntax = data.syntax.map((s) => s.code);
  const goal = goalOf(data, level, classesMode);
  return shuffle(
    data.dataset[data.levels[level].exercise].filter((e) => useful(analyze(e, syntax), goal)),
    rand,
  );
}

/** buildAnswer upstream: words with boxes, and the text around them. */
export function pieces(parsed: Parsed, goal: string[], needSpaces = true): Piece[] {
  const out: Piece[] = [];
  const gap = (t: string) => {
    if (t && (needSpaces || t !== " ")) out.push({ text: t, boxes: [] });
  };
  gap(parsed.cleaned.slice(0, parsed.indexes[0]));
  parsed.classes.forEach((c, i) => {
    out.push({ text: parsed.words[i], boxes: c.split("+").map((code) => (goal.includes(code) ? code : "_")) });
    const end = i < parsed.words.length - 1 ? parsed.indexes[i + 1] : parsed.cleaned.length;
    gap(parsed.cleaned.slice(parsed.indexes[i] + parsed.words[i].length, end));
  });
  return out;
}

/** Every box holds its expected class, and the others are empty ("_"). */
export function check(ps: Piece[], proposals: string[][]): boolean {
  return ps.every((p, i) => p.boxes.every((want, j) => (proposals[i]?.[j] ?? "_") === want));
}
