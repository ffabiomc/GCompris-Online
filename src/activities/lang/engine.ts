// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/lang/lang.js, quiz.js and spell_it.js.

import { shuffle } from "../../core/core";
import type { LangWord } from "./data";

export const MAX_WORDS = 12;

/** initLevel: the lesson in shuffled chunks of 12, the last one completed from the head. */
export function chunks(words: LangWord[], rnd: () => number = Math.random): LangWord[][] {
  const flat = [...words];
  const out: LangWord[][] = [];
  while (flat.length) out.push(shuffle(flat.splice(0, MAX_WORDS), rnd));
  const last = out.at(-1);
  if (last && last.length < MAX_WORDS) last.push(...words.slice(0, Math.min(MAX_WORDS - last.length, words.length - last.length)));
  return out;
}

/** quiz.js nextQuiz: the good word and up to 4 others, shuffled. */
export function quizChoices(good: LangWord, list: LangWord[], rnd: () => number = Math.random): LangWord[] {
  const selected = [good];
  for (const w of list) {
    if (w !== good) selected.push(w);
    if (selected.length > 4) break;
  }
  return shuffle(selected, rnd);
}

/** spell_it.js provideHint: right letters, the first wrong one, dots after. */
export function spellHint(word: string, answer: string): string {
  let hint = "";
  let firstWrong = 0;
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (c === " ") hint += " ";
    else if (answer[i] === c) hint += c;
    else if (firstWrong === 0) {
      hint += c;
      firstWrong = i;
    } else hint += ".";
  }
  return hint;
}
