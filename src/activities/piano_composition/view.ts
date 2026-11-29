// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/piano_composition/Piano_composition.qml,
// OptionsRow.qml, KeyOption.qml, MelodyList.qml and LyricsArea.qml: write
// music with the piano. Each level adds a feature: bass clef, clef choice
// and black keys, flats, note lengths, rests, then loading pre-defined or
// saved melodies (with their lyrics) and saving. Keys: 1–7 white keys,
// F2–F7 black keys, Space play, ← → octave, Backspace undo, Delete erase.

import "./piano_composition.css";
import { el } from "../../core/core";
import { createPiano, drawClef, drawNote, drawStaffLines, playNote, whiteKeys, type Clef, type NoteType } from "../../core/music";
import { load as loadStore, save as saveStore } from "../../core/storage";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Composition, levelOptions, type Element, type Melody } from "./engine";

const NOTE_TYPES: NoteType[] = ["Whole", "Half", "Quarter", "Eighth"];
const RESTS = ["whole", "half", "quarter", "eighth"];
const COLORED = ["C", "D", "E", "F", "G", "A", "B"];
const TREBLE_OCTAVES = [whiteKeys(13, 18), whiteKeys(18, 25), whiteKeys(25, 32), whiteKeys(32, 36)];
const BASS_OCTAVES = [whiteKeys(0, 4), whiteKeys(4, 11), whiteKeys(11, 18), whiteKeys(18, 22)];

export const pianoCompositionEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const melodies = (levelFiles[0]?.data as Melody[][] | undefined)?.[0] ?? [];
    const res = (f: string) => ctx.asset(`activities/piano_composition/resource/${f}`);
    const root = ctx.root;
    root.classList.add("piano-composition");

    const instruction = el("p", { className: "pc-instruction" });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const scroll = el("div", { className: "pc-staves" });
    scroll.append(svg);
    const message = el("p", { className: "pc-message" });
    const left = el("button", { type: "button", className: "pc-shift", textContent: "◀" });
    const right = el("button", { type: "button", className: "pc-shift", textContent: "▶" });
    const piano = createPiano(ctx, { onNote: (n) => addNote(n) });
    const lyrics = el("div", { className: "pc-lyrics" });
    const pianoBox = el("div", { className: "pc-piano" }, left, piano.element, right);
    const icon = (src: string, label: string) => {
      const b = el("button", { type: "button", className: "pc-option" }, el("img", { src, alt: "" }));
      b.title = label;
      b.setAttribute("aria-label", label);
      return b;
    };
    const bpmText = el("span", { className: "pc-bpm-text" });
    const bpmUp = el("button", { type: "button", className: "pc-bpm-btn", textContent: "▲" });
    const bpmDown = el("button", { type: "button", className: "pc-bpm-btn", textContent: "▼" });
    const bpm = el("div", { className: "pc-bpm" }, bpmUp, bpmText, bpmDown);
    const play = icon(res("play.svg"), ctx.t("pcPlay"));
    const clear = icon(res("erase.svg"), "erase");
    const undo = icon(res("undo.svg"), ctx.t("pcUndo"));
    const clefButton = icon(res("trebbleClefButton.svg"), ctx.t("pcTreble"));
    const restButton = icon(res("restquarter.svg"), ctx.t("pcQuarterRest"));
    const addRest = icon(res("add.svg"), ctx.t("pcQuarterRestAdded"));
    const accidental = icon(res("blacksharp.svg"), ctx.t("pcSharp"));
    const noteButton = icon(res("noteQuarter.svg"), ctx.t("pcQuarter"));
    const open = icon(res("open.svg"), "open");
    const saveButton = icon(res("save.svg"), "save");
    const lyricsButton = icon(res("piano.svg"), ctx.t("pcPiano"));
    const options = el("div", { className: "pc-options" }, bpm, play, clear, undo, clefButton, restButton, addRest, accidental, noteButton, open, saveButton, lyricsButton);
    const dialog = el("div", { className: "pc-dialog" });
    dialog.hidden = true;
    root.append(instruction, scroll, message, options, pianoBox, lyrics, dialog);

    let opts = levelOptions(0);
    let clef: Clef = "Treble";
    let octave = 1;
    let sharp = true;
    let noteType: NoteType = "Quarter";
    let restIndex = 2;
    let tempo = 120;
    let lyricsMode = false;
    let comp = new Composition("Treble");
    let playing = -1;
    let messageTimer = 0;
    const timers: number[] = [];

    function say(text: string) {
      message.textContent = text;
      message.classList.add("show");
      clearTimeout(messageTimer);
      messageTimer = window.setTimeout(() => message.classList.remove("show"), 1500);
    }

    // ----------------------------------------------------------- staves

    /** MultipleStaff: two staves visible, more below when the music is long. */
    function render() {
      const W = scroll.clientWidth;
      const H = scroll.clientHeight;
      if (!W || !H) return;
      const lh = Math.max(5, Math.min(H / 2 / 14, W / 40));
      const staffH = lh * 14;
      // Rows: a row starts with the clef in effect; clefs inside take 4 lh, notes 5 lh.
      const rows: { x: number; i: number }[][] = [[]];
      let x = 4 * lh;
      comp.elements.forEach((e, i) => {
        if (i === 0) return;
        const w = e.kind === "clef" ? 4 * lh : 5 * lh;
        if (x + w > W - lh) {
          rows.push([]);
          x = 4 * lh;
        }
        rows.at(-1)!.push({ x, i });
        x += w;
      });
      const count = Math.max(2, rows.length);
      svg.setAttribute("width", String(W));
      svg.setAttribute("height", String(count * staffH));
      svg.replaceChildren();
      for (let r = 0; r < count; r++) {
        const y = r * staffH;
        drawStaffLines(svg, 0, y, W, lh, r === count - 1);
        const first = rows[r]?.[0]?.i ?? comp.elements.length;
        drawClef(ctx, svg, comp.clefAt(first - 1 >= 0 ? first - 1 : 0), 0, y, lh);
        for (const { x: ex, i } of rows[r] ?? []) {
          const e = comp.elements[i];
          let g: SVGElement | undefined;
          if (e.kind === "clef") {
            g = drawClef(ctx, svg, e.clef, ex, y, lh);
            if (comp.selected === i) g.setAttribute("opacity", "0.5");
          } else {
            g = drawNote(ctx, { name: e.name, type: e.type as NoteType }, e.clef, ex, y, lh, { colored: COLORED, highlighted: playing === i, selected: comp.selected === i });
            if (g) svg.append(g);
          }
          if (!g) continue;
          (g as SVGElement & { style: CSSStyleDeclaration }).style.cursor = "pointer";
          g.addEventListener("click", () => select(i));
        }
      }
      // Keep the playing (or last) element visible.
      const target = playing >= 0 ? playing : comp.elements.length - 1;
      const row = rows.findIndex((rr) => rr.some((p) => p.i === target));
      if (row >= 0) scroll.scrollTop = Math.max(0, (row - 1) * staffH);
    }
    new ResizeObserver(render).observe(scroll);

    function select(i: number) {
      if (playing >= 0) return;
      comp.selected = comp.selected === i ? -1 : i;
      const e = comp.elements[i];
      if (comp.selected === i && e.kind === "note" && e.type !== "Rest") {
        setClef(e.clef);
        playNote(e.name, 500);
      }
      render();
    }

    // ----------------------------------------------------------- piano

    function setKeys() {
      const octaves = clef === "Treble" ? TREBLE_OCTAVES : BASS_OCTAVES;
      octave = Math.min(Math.max(0, octave), octaves.length - 1);
      piano.setKeys(octaves[octave], octave > 0, 7);
      piano.set({ blackLabels: opts.blackLabels, blackEnabled: opts.blackKeys, sharp, coloredLabels: COLORED });
      left.hidden = octave <= 0 || lyricsMode;
      right.hidden = octave >= octaves.length - 1 || lyricsMode;
      pianoBox.hidden = lyricsMode;
      lyrics.hidden = !lyricsMode;
    }

    function setClef(c: Clef) {
      if (c === clef) return;
      clef = c;
      octave = 1;
      clefButton.querySelector("img")!.src = res(c === "Treble" ? "trebbleClefButton.svg" : "bassClefButton.svg");
      clefButton.title = ctx.t(c === "Treble" ? "pcTreble" : "pcBass");
      setKeys();
    }

    function addNote(name: string) {
      if (playing >= 0) return;
      comp.add({ kind: "note", clef, name, type: noteType });
      playNote(name, 400);
      render();
    }

    // ----------------------------------------------------------- options

    function setLevel(i: number) {
      stop();
      opts = levelOptions(i);
      clef = "Treble";
      setClef(opts.clef);
      clef = opts.clef;
      octave = opts.octave;
      sharp = opts.sharp;
      noteType = "Quarter";
      restIndex = 2;
      tempo = 120;
      lyricsMode = false;
      lyrics.replaceChildren();
      comp = new Composition(clef);
      instruction.textContent = ctx.t(`pcIntro${Math.min(i, 6)}`);
      noteButton.hidden = !opts.noteTypes;
      clefButton.hidden = !opts.clefButton;
      open.hidden = saveButton.hidden = lyricsButton.hidden = !opts.openSave;
      accidental.hidden = !opts.accidentals;
      restButton.hidden = addRest.hidden = !opts.rests;
      updateOptions();
      setKeys();
      render();
    }

    function updateOptions() {
      noteButton.querySelector("img")!.src = res(`note${noteType}.svg`);
      restButton.querySelector("img")!.src = res(`rest${RESTS[restIndex]}.svg`);
      accidental.querySelector("img")!.src = res(sharp ? "blacksharp.svg" : "blackflat.svg");
      lyricsButton.querySelector("img")!.src = res(lyricsMode ? "lyrics.svg" : "piano.svg");
      play.querySelector("img")!.src = res(playing >= 0 ? "stop.svg" : "play.svg");
      bpmText.textContent = ctx.t("prBpm").replace("%1", String(tempo));
    }

    function stop() {
      timers.splice(0).forEach(clearTimeout);
      playing = -1;
      updateOptions();
    }

    function playMelody() {
      if (playing >= 0) {
        stop();
        render();
        return;
      }
      say(ctx.t("pcPlay"));
      comp.selected = -1;
      let t = 0;
      for (const n of comp.timeline(tempo)) {
        timers.push(
          window.setTimeout(() => {
            playing = n.index;
            if (!n.rest) playNote(n.name, n.ms);
            render();
          }, t),
        );
        t += n.ms;
      }
      timers.push(
        window.setTimeout(() => {
          stop();
          render();
        }, t),
      );
      playing = 0;
      updateOptions();
    }

    function erase() {
      if (playing >= 0 || comp.elements.length <= 1) return;
      if (comp.selected > 0) {
        comp.erase(comp.selected);
        render();
        return;
      }
      if (comp.selected === 0) return;
      ask(ctx.t("pcEraseAll"), [
        [ctx.t("dwYes"), () => {
          comp.eraseAll();
          lyrics.replaceChildren();
          render();
        }],
        [ctx.t("dwNo"), () => {}],
      ]);
    }

    function ask(text: string, buttons: [string, () => void][], extra: HTMLElement[] = []) {
      const close = el("button", { type: "button", className: "dialog-close" });
      close.setAttribute("aria-label", ctx.t("close"));
      close.addEventListener("click", () => (dialog.hidden = true));
      dialog.replaceChildren(
        close,
        el("p", { textContent: text }),
        ...extra,
        el(
          "div",
          { className: "pc-row" },
          ...buttons.map(([label, f]) => {
            const b = el("button", { type: "button", className: "pc-button", textContent: label });
            b.addEventListener("click", () => {
              dialog.hidden = true;
              f();
            });
            return b;
          }),
        ),
      );
      dialog.hidden = false;
    }

    const SAVE_KEY = "piano_composition:melodies";
    function saved(): { title: string; elements: Element[]; bpm: number }[] {
      return loadStore(SAVE_KEY, []);
    }

    function loadElements(elements: Element[], bpmValue: number, lyric?: Melody) {
      stop();
      comp.selected = -1;
      comp.elements = elements.map((e) => ({ ...e }));
      tempo = bpmValue;
      setClef(comp.clefAt(comp.elements.length - 1));
      lyrics.replaceChildren(
        ...(lyric
          ? [
              el("h3", { textContent: ctx.t("pcTitle").replace("%1", lyric.title) }),
              el("p", { className: "pc-origin", textContent: ctx.t("pcOrigin").replace("%1", ctx.tr(lyric._origin as Record<string, string>)) }),
              el("p", { textContent: lyric.lyrics }),
            ]
          : []),
      );
      updateOptions();
      render();
    }

    /** MelodyList: the pre-defined melodies, or the saved ones. */
    function openList() {
      const list = (items: { label: string; pick: () => void }[]) =>
        el(
          "div",
          { className: "pc-list" },
          ...items.map((it) => {
            const b = el("button", { type: "button", className: "pc-button", textContent: it.label });
            b.addEventListener("click", () => {
              dialog.hidden = true;
              it.pick();
            });
            return b;
          }),
        );
      ask(ctx.t("pcLoadType"), [
        [
          ctx.t("pcPredefined"),
          () =>
            ask(ctx.t("pcMelodies"), [], [
              list(
                melodies.map((m) => ({
                  label: m.title,
                  pick: () => {
                    const c = new Composition("Treble");
                    c.load(m.melody);
                    loadElements(c.elements, m.defaultBPM, m);
                  },
                })),
              ),
            ]),
        ],
        [
          ctx.t("pcSavedMelodies"),
          () =>
            ask(ctx.t("pcSavedMelodies"), [], [
              list(
                saved().map((m) => ({
                  label: m.title,
                  pick: () => loadElements(m.elements, m.bpm),
                })),
              ),
            ]),
        ],
      ]);
    }

    function saveMelody() {
      const list = saved();
      const title = new Date().toLocaleString(document.documentElement.lang || undefined);
      list.push({ title, elements: comp.elements, bpm: tempo });
      saveStore(SAVE_KEY, list);
      say(ctx.t("pcSaved").replace("%1", title));
    }

    bpmUp.addEventListener("click", () => {
      tempo = Math.min(180, tempo + 1);
      updateOptions();
    });
    bpmDown.addEventListener("click", () => {
      tempo = Math.max(50, tempo - 1);
      updateOptions();
    });
    play.addEventListener("click", playMelody);
    clear.addEventListener("click", erase);
    undo.addEventListener("click", () => {
      if (playing < 0 && comp.undo()) {
        say(ctx.t("pcUndo"));
        render();
      }
    });
    clefButton.addEventListener("click", () => {
      const c: Clef = clef === "Treble" ? "Bass" : "Treble";
      setClef(c);
      comp.add({ kind: "clef", clef: c, name: "", type: "" });
      say(ctx.t(c === "Treble" ? "pcTrebleAdded" : "pcBassAdded"));
      render();
    });
    noteButton.addEventListener("click", () => {
      noteType = NOTE_TYPES[(NOTE_TYPES.indexOf(noteType) + 1) % 4];
      say(ctx.t(`pc${noteType}`));
      updateOptions();
    });
    restButton.addEventListener("click", () => {
      restIndex = (restIndex + 1) % 4;
      say(ctx.t(`pc${NOTE_TYPES[restIndex]}Rest`));
      updateOptions();
    });
    addRest.addEventListener("click", () => {
      if (playing >= 0) return;
      comp.add({ kind: "note", clef, name: RESTS[restIndex], type: "Rest" });
      say(ctx.t(`pc${NOTE_TYPES[restIndex]}RestAdded`));
      render();
    });
    accidental.addEventListener("click", () => {
      sharp = !sharp;
      say(ctx.t(sharp ? "pcSharp" : "pcFlat"));
      updateOptions();
      setKeys();
    });
    lyricsButton.addEventListener("click", () => {
      lyricsMode = !lyricsMode;
      say(ctx.t(lyricsMode ? "pcLyrics" : "pcPiano"));
      updateOptions();
      setKeys();
    });
    open.addEventListener("click", openList);
    saveButton.addEventListener("click", saveMelody);
    left.addEventListener("click", () => {
      octave--;
      setKeys();
    });
    right.addEventListener("click", () => {
      octave++;
      setKeys();
    });

    return {
      levelCount: 7,
      setLevel,
      onKey(e) {
        if (!dialog.hidden) {
          if (e.key !== "Escape") return false;
          dialog.hidden = true;
          return true;
        }
        const n = Number(e.key);
        const f = /^F([2-7])$/.exec(e.key);
        const shift = octave > 0 || clef === "Bass" ? 0 : 7 - (clef === "Treble" ? TREBLE_OCTAVES : BASS_OCTAVES)[0].length;
        if (n >= 1 && n <= 7) piano.press(n - 1 - shift, false);
        else if (f && opts.blackKeys) piano.press(Number(f[1]) - 1 - shift, true);
        else if (e.key === " ") playMelody();
        else if (e.key === "ArrowLeft" && !left.hidden) left.click();
        else if (e.key === "ArrowRight" && !right.hidden) right.click();
        else if (e.key === "Backspace") undo.click();
        else if (e.key === "Delete") erase();
        else return false;
        return true;
      },
      destroy() {
        stop();
        clearTimeout(messageTimer);
      },
    };
  },
};
