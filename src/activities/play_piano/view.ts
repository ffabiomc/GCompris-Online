// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/play_piano/PlayPiano.qml: the staff shows
// (and plays) a melody, play the same notes on the piano. Keys 1–8 play
// the white keys, F2–F7 the black ones, Space plays the melody again,
// Backspace undoes the last answer.

import "./play_piano.css";
import { el, shuffle } from "../../core/core";
import { createPiano, createStaff, playNote, whiteKeys } from "../../core/music";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { blackKeysFor, clefFor, isNote } from "./engine";

const COLORED = 1;
const COLORLESS = 2;
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

export const playPianoEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: COLORED,
      choices: [
        { value: COLORED, label: "ppColored" },
        { value: COLORLESS, label: "ppColorless" },
      ],
    },
  ],
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("play-piano");
    const colored = () => ((ctx.settings.mode ?? COLORED) === COLORED ? LETTERS : []);

    const instruction = el("p", { className: "pp-instruction", textContent: ctx.t("ppInstruction") });
    const score = createScore();
    const staff = createStaff(ctx, { coloredNotes: colored(), onNoteClick: (i) => staff.notes[i] && playNote(staff.notes[i].name, 500) });
    const playButton = el("button", { type: "button", className: "pp-option" }, el("img", { src: ctx.asset("activities/piano_composition/resource/play.svg"), alt: "" }));
    const undoButton = el("button", { type: "button", className: "pp-option" }, el("img", { src: ctx.asset("activities/piano_composition/resource/undo.svg"), alt: "" }));
    playButton.setAttribute("aria-label", "play");
    undoButton.setAttribute("aria-label", ctx.t("dwUndo"));
    const piano = createPiano(ctx, { sharp: true, onNote: (n) => pressed(n) });
    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("ready") });
    const veil = el("div", { className: "pp-veil" }, ready);
    root.append(
      el("div", { className: "pp-top" }, instruction, score.element),
      staff.element,
      el("div", { className: "pp-bottom" }, piano.element, el("div", { className: "pp-options" }, playButton, undoButton)),
      veil,
    );

    let levels: string[][] = [];
    let level = 0;
    let list: string[] = [];
    let sub = 0;
    let answered = -1;
    let wrong: number[] = [];
    let blocked = true;
    let started = false;
    let timer = 0;
    const loaded = fetch(ctx.asset("activities/play_piano/dataset.json"))
      .then((r) => r.json())
      .then((d: { levels: string[][] }) => {
        levels = d.levels;
      });

    function enable() {
      const busy = blocked || staff.playing || !started;
      piano.set({ blackLabels: blackKeysFor(level), blackEnabled: blackKeysFor(level) && !busy, whiteEnabled: !busy });
    }

    function setLevel(i: number) {
      level = i;
      clearTimeout(timer);
      staff.stop();
      list = shuffle([...levels[i]]);
      sub = 0;
      score.set(0, list.length);
      const clef = clefFor(i);
      piano.setKeys(clef === "Treble" ? whiteKeys(18, 26) : whiteKeys(11, 19));
      if (started) startSub();
      else {
        staff.setNotes(clef, []);
        enable();
      }
    }

    function startSub() {
      answered = -1;
      wrong = [];
      blocked = false;
      staff.setColored(colored());
      staff.load(list[sub]);
      play();
    }

    function play() {
      staff.play(120, undefined, enable);
      enable();
    }

    function pressed(note: string) {
      if (blocked || staff.playing) return;
      playNote(note, 500);
      if (answered >= staff.notes.length - 1) return;
      answered++;
      const ok = isNote(list[sub], answered, note);
      if (!ok) wrong.push(answered);
      staff.answer(answered, ok);
      if (answered < staff.notes.length - 1) return;
      blocked = true;
      enable();
      timer = window.setTimeout(() => {
        if (!wrong.length) {
          sub++;
          score.set(sub, list.length);
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          score.win(() => {
            if (sub >= list.length) ctx.bonus.good(() => ctx.nextLevel(), "note");
            else startSub();
          });
        } else {
          ctx.sounds.playFile("core/resource/sounds/crash.wav");
          blocked = false;
          enable();
        }
      }, 1000);
    }

    function undo() {
      if (blocked || answered < 0) return;
      staff.answer(answered, null);
      if (wrong.at(-1) === answered) wrong.pop();
      answered--;
    }

    ready.addEventListener("click", () => {
      veil.hidden = true;
      started = true;
      startSub();
    });
    playButton.addEventListener("click", () => !blocked && play());
    undoButton.addEventListener("click", undo);

    return {
      levelCount: 10,
      ready: loaded,
      setLevel,
      onSettingsChanged() {
        staff.setColored(colored());
      },
      onKey(e) {
        if (!veil.hidden) {
          if (e.key !== "Enter" && e.key !== " ") return false;
          ready.click();
          return true;
        }
        const n = Number(e.key);
        const f = /^F([2-7])$/.exec(e.key);
        if (n >= 1 && n <= 8) piano.press(n - 1, false);
        else if (f) piano.press(Number(f[1]) - 1, true);
        else if (e.key === " ") !blocked && play();
        else if (e.key === "Backspace" || e.key === "Delete") undo();
        else return false;
        return true;
      },
      destroy() {
        clearTimeout(timer);
        staff.stop();
      },
    };
  },
};
