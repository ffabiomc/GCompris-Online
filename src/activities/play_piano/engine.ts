// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/play_piano/play_piano.js: play on the
// piano the notes written on the staff.

import { parseMelody } from "../../core/music";

/** checkAnswer: is the key the expected note ("C#4" against "C#4Quarter")? */
export function isNote(melody: string, index: number, key: string): boolean {
  const n = parseMelody(melody).notes[index];
  return n !== undefined && n.type === "Quarter" && n.name === key;
}

/** Levels 1–5 use the treble clef, 6–10 the bass clef; 4, 5, 9 and 10 have black keys. */
export const clefFor = (level: number) => (level < 5 ? "Treble" : "Bass");
export const blackKeysFor = (level: number) => [3, 4, 8, 9].includes(level);
