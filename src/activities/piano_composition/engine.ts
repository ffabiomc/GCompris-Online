// SPDX-License-Identifier: GPL-3.0-or-later
// The composition of upstream src/activities/piano_composition
// (MultipleStaff.qml, piano_composition.js): clefs and notes in a row,
// laid out on staves, with undo, insertion after the selection and erasing.

import { noteDuration, parseMelody, type Clef, type NoteType } from "../../core/music";

export interface Element {
  kind: "clef" | "note";
  clef: Clef;
  /** Note name ("C4"), or rest length ("quarter") for rests. */
  name: string;
  type: NoteType | "";
}

export interface Melody {
  title: string;
  _origin: unknown;
  lyrics: string;
  defaultBPM: number;
  melody: string;
}

/** The levels: what each one adds (Piano_composition.qml). */
export const levelOptions = (i: number) => ({
  clef: i === 1 ? ("Bass" as Clef) : ("Treble" as Clef),
  octave: i === 1 ? 0 : 1,
  noteTypes: i > 3,
  clefButton: i > 1,
  openSave: i > 5,
  accidentals: i >= 3,
  rests: i > 4,
  blackLabels: i >= 2,
  blackKeys: i > 1,
  sharp: i !== 3,
});

export class Composition {
  elements: Element[] = [];
  selected = -1;
  private undoStack: Element[][] = [];

  constructor(clef: Clef) {
    this.clear(clef);
  }

  clear(clef: Clef) {
    this.elements = [{ kind: "clef", clef, name: "", type: "" }];
    this.selected = -1;
  }

  /** The clef in effect at an index. */
  clefAt(i: number): Clef {
    for (let k = Math.min(i, this.elements.length - 1); k >= 0; k--) if (this.elements[k].kind === "clef") return this.elements[k].clef;
    return "Treble";
  }

  private push() {
    this.undoStack.push(this.elements.map((e) => ({ ...e })));
    if (this.undoStack.length > 5) this.undoStack.shift();
  }

  /** addMusicElement: at the end, or after the selected element. */
  add(e: Element) {
    this.push();
    if (this.selected === -1) {
      if (e.kind === "clef" && this.elements.at(-1)?.kind === "clef") this.elements[this.elements.length - 1] = e;
      else this.elements.push(e);
    } else this.elements.splice(this.selected + 1, 0, e);
    this.selected = -1;
  }

  /** eraseNote: never the first clef. */
  erase(i: number) {
    if (i <= 0) return;
    this.push();
    this.elements.splice(i, 1);
    this.selected = -1;
  }

  eraseAll() {
    this.push();
    this.clear(this.elements[0].clef);
  }

  undo(): boolean {
    const s = this.undoStack.pop();
    if (!s) return false;
    this.elements = s;
    this.selected = -1;
    return true;
  }

  /** loadFromData */
  load(data: string) {
    const m = parseMelody(data);
    this.push();
    this.elements = [{ kind: "clef", clef: m.clef, name: "", type: "" }, ...m.notes.map((n) => ({ kind: "note" as const, clef: m.clef, name: n.name, type: n.type }))];
    this.selected = -1;
  }

  /** The notes and rests to play, with their durations. */
  timeline(bpm: number): { index: number; name: string; rest: boolean; ms: number }[] {
    return this.elements.flatMap((e, index) => (e.kind === "note" ? [{ index, name: e.name, rest: e.type === "Rest", ms: noteDuration(e.type === "Rest" ? e.name : e.type, bpm) }] : []));
  }
}
