// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/note_names/NoteNames.qml: notes slide on
// the staff towards the clef; press the right piano key before they reach
// it. Each level first introduces its new notes, then mixes them with the
// ones already learned until the progress bar is full. Keys 1–7 answer
// with the note letter, ← → shift the keyboards.

import "./note_names.css";
import { el } from "../../core/core";
import { createPiano, createStaff, keyLabel, noteSprite, playNote, type Clef } from "../../core/music";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { DECREASE, INCREASE, keyboards, notesSequence, REFERENCE_NOTES, startOctave, type NoteLevel } from "./engine";

interface Sliding {
  note: string;
  arrived: boolean;
  sprite: SVGSVGElement;
  anim: Animation;
}

export const noteNamesEngine: Engine = {
  settings: () => [{ type: "range", key: "speed", label: "nnSpeed", min: 1, max: 5, default: 5 }],
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as NoteLevel[]);
    const root = ctx.root;
    root.classList.add("note-names");
    const speed = () => ctx.settings.speed ?? 5;

    const progress = el("div", { className: "nn-progress" }, el("div"), el("span"));
    const staff = createStaff(ctx, { fill: true });
    const lane = el("div", { className: "nn-lane" });
    staff.element.append(lane);
    const message = el("button", { type: "button", className: "nn-message" });
    const left = el("button", { type: "button", className: "nn-shift", textContent: "◀" });
    const right = el("button", { type: "button", className: "nn-shift", textContent: "▶" });
    const pianos = [0, 1].map(() => createPiano(ctx, { onNote: (n) => answer(n) }));
    const keysBox = el("div", { className: "nn-keys" }, ...pianos.map((p) => p.element));
    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("ready") });
    const veil = el("div", { className: "nn-veil" }, ready);
    root.append(progress, staff.element, el("div", { className: "nn-middle" }, left, message, right), keysBox, veil);
    message.hidden = true;

    let level: NoteLevel;
    let levelIndex = 0;
    let clef: Clef = "Treble";
    let octave = 1;
    let tutorialNotes: string[] = [];
    let tutorial = true;
    let sequence: string[] = [];
    let current = 0;
    let toDisplay = 0;
    let percent = 0;
    let sliding: Sliding[] = [];
    let addTimer = 0;
    let addStarted = 0;
    let addLeft = 0;
    let nameTimer = 0;
    let paused = false;
    let started = false;
    let intro: ReturnType<typeof showTutorial> | null = null;

    const label = (n: string) => keyLabel(ctx, n);

    function setKeys() {
      // The note to name (for tests and assistive tools).
      root.dataset.expected = !tutorial && sliding.length ? sequence[current] : "";
      const [a, b] = keyboards(clef, octave);
      pianos[0].setKeys(a, false, 7);
      pianos[1].setKeys(b, false, 7);
      for (const p of pianos) p.set({ blackLabels: false, blackEnabled: false, coloredLabels: REFERENCE_NOTES[clef], labelColor: "#ff6666", whiteEnabled: message.hidden && sliding.length > 0 });
      left.hidden = octave <= 0;
      right.hidden = octave >= 2;
    }

    function setProgress(p: number) {
      percent = Math.max(0, Math.min(100, p));
      (progress.firstElementChild as HTMLElement).style.width = `${percent}%`;
      (progress.lastElementChild as HTMLElement).textContent = `${percent}%`;
    }

    function clearNotes() {
      for (const s of sliding) {
        s.anim.cancel();
        s.sprite.remove();
      }
      sliding = [];
      clearTimeout(addTimer);
      clearTimeout(nameTimer);
      paused = false;
    }

    /** displayNote: a note enters on the right and slides to the clef. */
    function displayNote(note: string) {
      const g = staff.geometry();
      const sprite = noteSprite(ctx, { name: note, type: "Quarter" }, clef, g.lh);
      sprite.classList.add("nn-note");
      sprite.style.left = `${g.left}px`;
      sprite.style.top = `${g.top}px`;
      lane.append(sprite);
      const from = g.width - g.lh * 5;
      const to = g.lh * 4;
      const anim = sprite.animate([{ translate: `${from}px 0` }, { translate: `${to}px 0` }], { duration: tutorial ? 9000 : 45000 / speed(), fill: "forwards" });
      const item: Sliding = { note, sprite, anim, arrived: false };
      anim.onfinish = () => {
        item.arrived = true;
        if (!tutorial && sliding[0] === item) showName();
      };
      sliding.push(item);
      if (paused) anim.pause();
      playNote(note, 500);
      if (!tutorial) scheduleAdd(13500 / speed());
      setKeys();
    }

    function scheduleAdd(ms: number) {
      clearTimeout(addTimer);
      addStarted = performance.now();
      addLeft = ms;
      addTimer = window.setTimeout(() => {
        toDisplay = (toDisplay + 1) % sequence.length;
        displayNote(sequence[toDisplay]);
      }, ms);
    }

    function pause() {
      paused = true;
      for (const s of sliding) s.anim.pause();
      clearTimeout(addTimer);
      addLeft = Math.max(0, addLeft - (performance.now() - addStarted));
    }

    function resume() {
      paused = false;
      for (const s of sliding) if (s.anim.playState === "paused") s.anim.play();
      if (!tutorial && percent < 100) scheduleAdd(addLeft);
    }

    function removeFirst() {
      const s = sliding.shift();
      s?.anim.cancel();
      s?.sprite.remove();
    }

    /** displayNoteNameTimer: the name of the note for 2 s, then wrongAnswer. */
    function showName() {
      if (paused) return;
      pause();
      message.textContent = label(sequence[current]);
      message.hidden = false;
      setKeys();
      nameTimer = window.setTimeout(() => {
        message.hidden = true;
        // wrongAnswer: the note that reached the clef goes away.
        if (sliding[0]?.arrived) {
          removeFirst();
          current = (current + 1) % sequence.length;
        }
        setProgress(percent - DECREASE);
        resume();
        if (!sliding.length) scheduleAdd(13500 / speed());
        setKeys();
        if (sliding[0]?.arrived) showName();
      }, 2000);
    }

    function answer(note: string, letterOnly = false) {
      if (tutorial || !message.hidden || !sliding.length) return;
      const expected = sequence[current];
      const ok = letterOnly ? expected[0] === note : expected === note;
      if (!letterOnly) playNote(note, 500);
      if (!ok) {
        showName();
        return;
      }
      current = (current + 1) % sequence.length;
      removeFirst();
      setProgress(percent + INCREASE);
      if (percent >= 100) {
        clearNotes();
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      } else if (!sliding.length) scheduleAdd(13500 / speed());
      setKeys();
      if (sliding[0]?.arrived) showName();
    }

    /** showTutorial: each new note with its name; a click shows the next one. */
    function nextTutorial() {
      clearNotes();
      message.hidden = true;
      if (tutorialNotes.length) {
        const n = tutorialNotes.shift()!;
        displayNote(n);
        message.textContent = ctx.t("nnNewNote").replace("%1", label(n));
        message.hidden = false;
      } else {
        tutorial = false;
        progress.hidden = false;
        current = toDisplay = 0;
        setProgress(0);
        sequence = notesSequence(levels, levelIndex);
        displayNote(sequence[0]);
      }
      setKeys();
    }
    message.addEventListener("click", () => tutorial && nextTutorial());

    function setLevel(i: number) {
      levelIndex = i;
      level = levels[i];
      clef = level.clef;
      octave = startOctave(clef);
      clearNotes();
      staff.setNotes(clef, []);
      tutorial = true;
      tutorialNotes = [...level.sequence];
      progress.hidden = true;
      message.hidden = true;
      setKeys();
      if (started) nextTutorial();
    }

    ready.addEventListener("click", () => {
      veil.hidden = true;
      started = true;
      nextTutorial();
    });
    left.addEventListener("click", () => {
      octave = Math.max(0, octave - 1);
      setKeys();
    });
    right.addEventListener("click", () => {
      octave = Math.min(2, octave + 1);
      setKeys();
    });

    return {
      levelCount: levels.length,
      ready: Promise.resolve().then(() => {
        intro = showTutorial(ctx, [{ text: ctx.t("nnObjective"), rich: true }], () => (intro = null), true);
      }),
      setLevel,
      onSettingsChanged() {
        setLevel(levelIndex);
      },
      onKey(e) {
        if (intro) return intro.key(e);
        if (!veil.hidden) {
          if (e.key !== "Enter" && e.key !== " ") return false;
          ready.click();
          return true;
        }
        const n = Number(e.key);
        if (n >= 1 && n <= 7) answer("CDEFGAB"[n - 1], true);
        else if (e.key === "ArrowLeft" && !left.hidden) left.click();
        else if (e.key === "ArrowRight" && !right.hidden) right.click();
        else if ((e.key === "Enter" || e.key === " ") && tutorial && !message.hidden) nextTutorial();
        else return false;
        return true;
      },
      destroy() {
        clearNotes();
      },
    };
  },
};
