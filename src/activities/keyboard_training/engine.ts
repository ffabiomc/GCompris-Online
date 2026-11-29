// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/keyboard_training/keyboard_training.js:
// type the letter shown; each level uses the letters of a gletters level.

import { shuffle } from "../../core/core";

/** initRandomWord / getRandomWord: every letter of the level once, in random order. */
export const letterOrder = (words: string[], rnd: () => number = Math.random) => shuffle([...words], rnd);

/** toCaseSetting */
export const withCase = (s: string, upper: boolean) => (upper ? s.toLocaleUpperCase() : s.toLocaleLowerCase());
