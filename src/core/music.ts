// SPDX-License-Identifier: GPL-3.0-or-later
// The shared music pieces of upstream src/activities/piano_composition:
// notes and melodies, GSynth (a small synthesizer, here with Web Audio),
// MultipleStaff / MusicElement (the staff and its notes) and
// PianoOctaveKeyboard / PianoKey.

import { el } from "./core";
import { NOTE_POSITIONS } from "./music-positions";
import type { ActivityContext } from "./types";

export type Clef = "Treble" | "Bass";
export type NoteType = "Whole" | "Half" | "Quarter" | "Eighth" | "Rest";

export interface MusicNote {
  /** "C4", "F#4", "Bb3"; for a rest: "whole", "half", "quarter", "eighth". */
  name: string;
  type: NoteType;
}

/** loadFromData: "Treble E4Quarter C4Quarter quarterRest". */
export function parseMelody(data: string): { clef: Clef; notes: MusicNote[] } {
  const [clef, ...items] = data.trim().split(/\s+/);
  const notes = items.map((s): MusicNote => {
    if (s.endsWith("Rest")) return { name: s.slice(0, -4), type: "Rest" };
    const acc = s[1] === "#" || s[1] === "b";
    return { name: s.slice(0, acc ? 3 : 2), type: s.slice(acc ? 3 : 2) as NoteType };
  });
  return { clef: clef as Clef, notes };
}

const OCTAVE1: Record<string, number> = { C: 24, "C#": 25, Db: 25, D: 26, "D#": 27, Eb: 27, E: 28, F: 29, "F#": 30, Gb: 30, G: 31, "G#": 32, Ab: 32, A: 33, "A#": 34, Bb: 34, B: 35 };

/** playNoteAudio: the MIDI number of a note ("C4" → 60). */
export function midiNumber(name: string): number {
  const acc = name[1] === "#" || name[1] === "b";
  const letter = name.slice(0, acc ? 2 : 1);
  const octave = Number(name.slice(acc ? 2 : 1));
  return octave * 12 + OCTAVE1[letter] - 12;
}

/** MusicElement.calculateTimerDuration */
export function noteDuration(type: string, bpm: number): number {
  const t = type.toLowerCase();
  return t === "whole" ? 240000 / bpm : t === "half" ? 120000 / bpm : t === "quarter" ? 60000 / bpm : 30000 / bpm;
}

/** The position of a note on the staff (see NOTE_POSITIONS), or undefined. */
export function staffPosition(note: MusicNote, clef: Clef): number | undefined {
  return note.type === "Rest" ? NOTE_POSITIONS[`${note.name}Rest`] : NOTE_POSITIONS[`${clef}${note.name}`];
}

/** MusicElement noteColorMap, by note letter (and accidental). */
export const NOTE_COLORS: Record<string, string> = {
  C: "#FF0000", D: "#FF7F00", E: "#FFFF00", F: "#32CD32", G: "#6495ED", A: "#D02090", B: "#FF1493",
  "C#": "#FF6347", "D#": "#FFD700", "F#": "#20B2AA", "G#": "#8A2BE2", "A#": "#FF00FF",
  Db: "#FF6347", Eb: "#FFD700", Gb: "#20B2AA", Ab: "#8A2BE2", Bb: "#FF00FF",
};

export const noteColor = (name: string) => NOTE_COLORS[name[1] === "#" || name[1] === "b" ? name.slice(0, 2) : name[0]];

// ------------------------------------------------------------------ GSynth

let audio: AudioContext | null = null;

/** GSynth.generate: a soft piano-like tone for a MIDI note. */
export function playMidi(midi: number, durationMs = 500): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime;
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const length = Math.max(0.25, Math.min(2.5, durationMs / 1000 + 0.15));
    const out = audio.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.35, now + 0.01);
    out.gain.exponentialRampToValueAtTime(0.0001, now + length);
    out.connect(audio.destination);
    [1, 2, 3, 4].forEach((h, i) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.type = i === 0 ? "triangle" : "sine";
      o.frequency.value = freq * h;
      g.gain.value = [1, 0.35, 0.15, 0.08][i];
      o.connect(g).connect(out);
      o.start(now);
      o.stop(now + length + 0.05);
    });
  } catch {
    /* no Web Audio */
  }
}

export const playNote = (name: string, durationMs = 500) => playMidi(midiNumber(name), durationMs);

// --------------------------------------------------------- MultipleStaff

export interface StaffOptions {
  /** Letters of the notes drawn with their color (coloredNotes). */
  coloredNotes?: string[];
  /** Minimum number of note places on the staff (maxItemsOnTheStaff). */
  minItems?: number;
  onNoteClick?: (index: number) => void;
  /** The staff takes the whole width, the line height from the height (note_names). */
  fill?: boolean;
}

export interface Staff {
  element: HTMLElement;
  clef: Clef;
  notes: MusicNote[];
  load(data: string): void;
  setNotes(clef: Clef, notes: MusicNote[]): void;
  setColored(letters: string[]): void;
  /** indicateAnsweredNote / revertAnswer */
  answer(index: number, ok: boolean | null): void;
  /** Plays the notes (with the highlight), calls back at each note and at the end. */
  play(bpm?: number, onNote?: (i: number) => void, onEnd?: () => void, sound?: boolean): void;
  stop(): void;
  readonly playing: boolean;
  /** The x of the center of a note, in the staff element (for the pulse marker). */
  noteX(index: number): number;
  layout(): void;
  /** The line height and the position of the staff drawing in the element. */
  geometry(): { lh: number; left: number; top: number; width: number };
}

/**
 * One staff (MultipleStaff with nbStaves 1): the clef and the notes, sized
 * to the element's box like play_piano (relativeSizeUnit).
 */
export function createStaff(ctx: ActivityContext, options: StaffOptions = {}): Staff {
  const res = (f: string) => ctx.asset(`activities/piano_composition/resource/${f}`);
  const box = el("div", { className: "music-staff" });
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  box.append(svg);
  let colored = options.coloredNotes ?? [];
  const answers = new Map<number, boolean>();
  let highlighted = -1;
  const timers: number[] = [];
  let playing = false;
  let lh = 10;

  const node = (tag: string, attrs: Record<string, string | number>) => {
    const n = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };

  const staff: Staff = {
    element: box,
    clef: "Treble",
    notes: [],
    get playing() {
      return playing;
    },
    load(data) {
      const m = parseMelody(data);
      staff.setNotes(m.clef, m.notes);
    },
    setNotes(clef, notes) {
      staff.clef = clef;
      staff.notes = notes;
      box.dataset.notes = notes.map((n) => n.name).join(" ");
      answers.clear();
      highlighted = -1;
      staff.layout();
    },
    setColored(letters) {
      colored = letters;
      staff.layout();
    },
    answer(i, ok) {
      if (ok === null) answers.delete(i);
      else answers.set(i, ok);
      staff.layout();
    },
    geometry() {
      const width = Number(svg.getAttribute("width")) || 0;
      return { lh, left: (box.clientWidth - width) / 2, top: (box.clientHeight - lh * 14) / 2, width };
    },
    noteX(i) {
      return 4 * lh + i * 5 * lh + 2.5 * lh;
    },
    play(bpm = 120, onNote, onEnd, sound = true) {
      staff.stop();
      playing = true;
      let t = 0;
      staff.notes.forEach((n, i) => {
        const d = noteDuration(n.type === "Rest" ? n.name : n.type, bpm);
        timers.push(
          window.setTimeout(() => {
            highlighted = i;
            staff.layout();
            if (sound && n.type !== "Rest") playNote(n.name, d);
            onNote?.(i);
          }, t),
        );
        t += d;
      });
      timers.push(
        window.setTimeout(() => {
          playing = false;
          highlighted = -1;
          staff.layout();
          onEnd?.();
        }, t),
      );
    },
    stop() {
      timers.splice(0).forEach(clearTimeout);
      playing = false;
      highlighted = -1;
    },
    layout() {
      const W = box.clientWidth;
      const H = box.clientHeight;
      if (!W || !H) return;
      const items = Math.max(options.minItems ?? 5, staff.notes.length + 1);
      lh = Math.max(4, options.fill ? Math.min(H / 14, W / 20) : Math.min(H / 14, W / (5 * items)));
      const width = options.fill ? W : lh * 5 * items;
      svg.setAttribute("width", String(width));
      svg.setAttribute("height", String(lh * 14));
      svg.setAttribute("viewBox", `0 0 ${width} ${lh * 14}`);
      svg.replaceChildren();
      const thick = Math.max(1, lh * 0.2);
      for (let i = 0; i < 5; i++) svg.append(node("rect", { x: 0, y: (i + 4) * lh, width, height: thick, fill: "black" }));
      svg.append(node("rect", { x: width - thick * 2, y: 4 * lh, width: thick * 2, height: 4 * lh + thick, fill: "black" }));
      svg.append(node("rect", { x: width - thick * 4, y: 4 * lh, width: thick, height: 4 * lh + thick, fill: "black" }));
      svg.append(node("image", { href: res(`${staff.clef.toLowerCase()}Clef.svg`), x: 0, y: 2 * lh, width: 4 * lh, height: 8 * lh }));
      staff.notes.forEach((n, i) => {
        const g = drawNote(ctx, n, staff.clef, 4 * lh + i * 5 * lh, 0, lh, { colored, highlighted: highlighted === i, answer: answers.get(i) });
        if (!g) return;
        g.style.cursor = options.onNoteClick ? "pointer" : "";
        if (options.onNoteClick) g.addEventListener("click", () => options.onNoteClick!(i));
        svg.append(g);
      });
    },
  };
  new ResizeObserver(() => staff.layout()).observe(box);
  return staff;
}

// --------------------------------------------------- PianoOctaveKeyboard

const WHITE = ["F1", "G1", "A1", "B1", ...[2, 3, 4, 5].flatMap((o) => ["C", "D", "E", "F", "G", "A", "B"].map((l) => `${l}${o}`)), "C6", "D6", "E6", "F6"];

/** whiteKeyNoteLabelsArray slices (e.g. play_piano treble: 18–26 = C4…C5). */
export const whiteKeys = (from: number, to: number) => WHITE.slice(from, to);

export interface PianoOptions {
  /** Labels of the black keys with sharps (true) or flats. */
  sharp?: boolean;
  /** Letters whose labels are colored. */
  coloredLabels?: string[];
  onNote: (name: string) => void;
}

export interface Piano {
  element: HTMLElement;
  /** The white keys; with slots, fewer keys are pushed to the right (keyboardOffset). */
  setKeys(white: string[], leftBlack?: boolean, slots?: number): void;
  set(options: { whiteLabels?: boolean; blackLabels?: boolean; blackEnabled?: boolean; whiteEnabled?: boolean; sharp?: boolean; coloredLabels?: string[]; labelColor?: string }): void;
  /** playKey: press the n-th white key, or the black key on its left. */
  press(index: number, black: boolean): void;
}

/** The label of a key: "C4" → "C4" (or "Do4", translated), "C#4" → "C♯4". */
export function keyLabel(ctx: ActivityContext, name: string): string {
  const acc = name[1] === "#" ? "♯" : name[1] === "b" ? "♭" : "";
  const letter = name[0];
  const octave = name.slice(acc ? 2 : 1);
  const key = `pk${letter}${acc === "♯" ? "s" : acc === "♭" ? "b" : ""}`;
  const t = ctx.t(key);
  return (t === key ? `${letter}${acc}%1` : t).replace("%1", octave);
}

const flatOf = (sharp: string) => {
  const order = ["C", "D", "E", "F", "G", "A", "B"];
  return `${order[order.indexOf(sharp[0]) + 1] ?? "C"}b${sharp.slice(2)}`;
};

export function createPiano(ctx: ActivityContext, options: PianoOptions): Piano {
  const box = el("div", { className: "music-piano" });
  let keys: string[] = [];
  let leftBlack = false;
  const state = { whiteLabels: true, blackLabels: true, blackEnabled: true, whiteEnabled: true, sharp: options.sharp ?? true, coloredLabels: options.coloredLabels ?? ["C", "D", "E", "F", "G", "A", "B"], labelColor: "" };
  let slots = 0;
  const whites: HTMLElement[] = [];
  const blacks: (HTMLElement | null)[] = [];

  function key(name: string, black: boolean, enabled: boolean, labels: boolean) {
    const b = el("button", { type: "button", className: `music-key ${black ? "black" : "white"}` });
    if (labels) {
      const label = el("span", { className: "music-key-label", textContent: keyLabel(ctx, name) });
      if (state.coloredLabels.includes(name[0])) label.style.background = state.labelColor || (noteColor(name) ?? "white");
      b.append(label);
    }
    b.disabled = !enabled;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (b.disabled) return;
      b.animate([{ scale: 1 }, { scale: 0.95 }, { scale: 1 }], { duration: 300 });
      options.onNote(name);
    });
    return b;
  }

  function render() {
    whites.length = 0;
    blacks.length = 0;
    box.replaceChildren();
    box.style.setProperty("--whites", String(keys.length));
    for (let i = keys.length; i < slots; i++) box.append(el("div", { className: "music-slot" }));
    keys.forEach((w, i) => {
      const slot = el("div", { className: "music-slot" });
      const white = key(w, false, state.whiteEnabled, state.whiteLabels);
      slot.append(white);
      whites.push(white);
      // The black key on the left of D, E, G, A, B.
      let black: HTMLElement | null = null;
      if ((i || leftBlack) && "DEGAB".includes(w[0])) {
        const order = ["C", "D", "E", "F", "G", "A", "B"];
        const sharp = `${order[order.indexOf(w[0]) - 1]}#${w.slice(1)}`;
        black = key(state.sharp ? sharp : flatOf(sharp), true, state.blackEnabled, state.blackLabels);
        slot.append(black);
      }
      blacks.push(black);
      box.append(slot);
    });
  }

  return {
    element: box,
    setKeys(white, left = false, n = 0) {
      keys = white;
      leftBlack = left;
      slots = n;
      render();
    },
    set(o) {
      Object.assign(state, o);
      render();
    },
    press(i, black) {
      const k = black ? blacks[i] : whites[i];
      if (k && !(k as HTMLButtonElement).disabled) k.dispatchEvent(new PointerEvent("pointerdown"));
    },
  };
}

/**
 * A note alone (with its ledger lines), drawn like on a staff of line height
 * lh: 5 lh wide, 14 lh high, to slide over a staff (note_names).
 */
export function noteSprite(ctx: ActivityContext, note: MusicNote, clef: Clef, lh: number, color = ""): SVGSVGElement {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  const node = (tag: string, attrs: Record<string, string | number>) => {
    const n = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  svg.setAttribute("width", String(5 * lh));
  svg.setAttribute("height", String(14 * lh));
  const pos = staffPosition(note, clef) ?? 3;
  const thick = Math.max(1, lh * 0.2);
  for (let k = 3; k >= pos + 3; k--) svg.append(node("rect", { x: 0, y: k * lh - thick / 2, width: 5 * lh, height: thick, fill: "black" }));
  for (let k = 9; k <= pos + 3; k++) svg.append(node("rect", { x: 0, y: k * lh - thick / 2, width: 5 * lh, height: thick, fill: "black" }));
  const down = pos <= 3;
  const top = down ? (pos + 2) * lh : (pos - 1) * lh;
  const g = node("g", down ? { transform: `rotate(180 ${2.5 * lh} ${top + 2.5 * lh})` } : {});
  if (color) g.append(node("circle", { cx: 2.5 * lh, cy: top + 2.5 * lh, r: 2 * lh, fill: color, opacity: 0.8 }));
  g.append(node("image", { href: ctx.asset(`activities/piano_composition/resource/note${note.type}.svg`), x: 0, y: top, width: 5 * lh, height: 5 * lh }));
  svg.append(g);
  return svg;
}

const SVG_NS = "http://www.w3.org/2000/svg";
function svgNode(tag: string, attrs: Record<string, string | number>) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

/**
 * MusicElement: a note (or rest) at x on a staff whose top (4 lines above
 * the first line) is at y, with ledger lines, color, accidental, highlight
 * and answer mark. Returns undefined for a note out of the staff.
 */
export function drawNote(
  ctx: ActivityContext,
  n: MusicNote,
  clef: Clef,
  x: number,
  y: number,
  lh: number,
  o: { colored?: string[]; highlighted?: boolean; selected?: boolean; answer?: boolean } = {},
): SVGGElement | undefined {
  const res = (f: string) => ctx.asset(`activities/piano_composition/resource/${f}`);
  const pos = staffPosition(n, clef);
  if (pos === undefined) return undefined;
  const thick = Math.max(1, lh * 0.2);
  const g = svgNode("g", {}) as SVGGElement;
  if (n.type !== "Rest") {
    for (let k = 3; k >= pos + 3; k--) g.append(svgNode("rect", { x, y: y + k * lh - thick / 2, width: 5 * lh, height: thick, fill: "black" }));
    for (let k = 9; k <= pos + 3; k++) g.append(svgNode("rect", { x, y: y + k * lh - thick / 2, width: 5 * lh, height: thick, fill: "black" }));
  }
  const down = n.type !== "Rest" && pos <= 3;
  const top = y + (down ? (pos + 2) * lh : (pos - 1) * lh);
  if (o.selected) g.append(svgNode("rect", { x, y: top, width: 5 * lh, height: 5 * lh * 0.9, rx: lh, fill: "blue", opacity: 0.6, stroke: "white" }));
  if (o.highlighted) g.append(svgNode("rect", { x: x + 2, y: top + 2, width: 5 * lh - 4, height: 5 * lh * 0.9, rx: lh, fill: "none", stroke: "#373737", "stroke-width": lh * 0.5 }));
  const inner = svgNode("g", down ? { transform: `rotate(180 ${x + 2.5 * lh} ${top + 2.5 * lh})` } : {});
  if (n.type !== "Rest" && o.colored?.includes(n.name[0])) inner.append(svgNode("circle", { cx: x + 2.5 * lh, cy: top + 2.5 * lh, r: 2 * lh, fill: noteColor(n.name) ?? "white", opacity: 0.8 }));
  inner.append(svgNode("image", { href: res(n.type === "Rest" ? `rest${n.name}.svg` : `note${n.type}.svg`), x, y: top, width: 5 * lh, height: 5 * lh }));
  g.append(inner);
  const accidental = n.type !== "Rest" ? (n.name[1] === "#" ? "sharp" : n.name[1] === "b" ? "flat" : "") : "";
  const markY = (down ? y + (pos + 3) * lh : top + 5 * lh) - 2 * lh;
  if (accidental) g.append(svgNode("image", { href: res(`black${accidental}.svg`), x: x - lh * 0.4, y: markY, width: 2 * lh, height: 2 * lh }));
  if (o.answer !== undefined) g.append(svgNode("image", { href: res(o.answer ? "passed.svg" : "failed.svg"), x: x + 3 * lh, y: markY, width: 2 * lh, height: 2 * lh }));
  return g;
}

/** Staff: the 5 lines from x to x + width, the top of the staff at y. */
export function drawStaffLines(svg: SVGElement, x: number, y: number, width: number, lh: number, end = false) {
  const thick = Math.max(1, lh * 0.2);
  for (let i = 0; i < 5; i++) svg.append(svgNode("rect", { x, y: y + (i + 4) * lh, width, height: thick, fill: "black" }));
  svg.append(svgNode("rect", { x: x + width - (end ? thick * 2 : thick), y: y + 4 * lh, width: end ? thick * 2 : thick, height: 4 * lh + thick, fill: "black" }));
  if (end) svg.append(svgNode("rect", { x: x + width - thick * 4, y: y + 4 * lh, width: thick, height: 4 * lh + thick, fill: "black" }));
}

export function drawClef(ctx: ActivityContext, svg: SVGElement, clef: Clef, x: number, y: number, lh: number): SVGElement {
  const img = svgNode("image", { href: ctx.asset(`activities/piano_composition/resource/${clef.toLowerCase()}Clef.svg`), x, y: y + 2 * lh, width: 4 * lh, height: 8 * lh });
  svg.append(img);
  return img;
}
