// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/note_names/note_names.js: name the notes
// sliding on the staff; each level adds new notes to those already learned.

import { shuffle } from "../../core/core";
import { whiteKeys } from "../../core/music";

export interface NoteLevel {
  clef: "Treble" | "Bass";
  sequence: string[];
}

export const REFERENCE_NOTES = { Treble: ["C", "G"], Bass: ["F", "C"] };
export const INCREASE = 2;
export const DECREASE = 4;

/** formNewNotesSequence: 25 notes of the previous levels (same clef), 25 of this one, shuffled. */
export function notesSequence(levels: NoteLevel[], level: number, rnd: () => number = Math.random): string[] {
  const out: string[] = [];
  const target = levels[level].sequence;
  for (let i = 0; i < level && out.length < 25; i++)
    if (levels[i].clef === levels[level].clef) for (let j = 0; j < levels[i].sequence.length && out.length < 25; j++) out.push(levels[i].sequence[j]);
  for (let i = 0; out.length && out.length < 25; i++) out.push(out[i % out.length]);
  for (let i = 0; out.length < 50; i++) out.push(target[i % target.length]);
  return shuffle(out, rnd);
}

/** The keyboards (two octaves joined) for an octave shift, as in NoteNames.qml. */
export function keyboards(clef: "Treble" | "Bass", octave: number): [string[], string[]] {
  const first = clef === "Treble" ? [whiteKeys(11, 18), whiteKeys(18, 25), whiteKeys(25, 32)] : [whiteKeys(0, 4), whiteKeys(4, 11), whiteKeys(11, 18)];
  const second = clef === "Treble" ? [whiteKeys(18, 25), whiteKeys(25, 32), whiteKeys(32, 34)] : [whiteKeys(4, 11), whiteKeys(11, 18), whiteKeys(18, 25)];
  return [first[octave], second[octave]];
}

export const startOctave = (clef: "Treble" | "Bass") => (clef === "Treble" ? 1 : 2);
