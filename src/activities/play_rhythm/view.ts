// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/play_rhythm/PlayRhythm.qml: the rhythm is
// played first (with the red pulse marker on odd levels), then tap the drum
// (or Space) in rhythm, the marker moving over the notes. On even levels
// the marker is hidden and the metronome gives the beat. Enter plays again,
// ↑ ↓ change the tempo, Tab starts/stops the metronome.

import "./play_rhythm.css";
import { el, shuffle } from "../../core/core";
import { createStaff, playMidi } from "../../core/music";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { markerX, noteTimes, onNote, type RhythmLevel } from "./engine";

const DRUM = 60; // C4, as shown on the staff
const DRUM_MS = 150;

export const playRhythmEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/play_rhythm/resource/${f}`);
    const root = ctx.root;
    root.classList.add("play-rhythm");

    const instruction = el("p", { className: "pr-instruction" });
    const score = createScore();
    const staff = createStaff(ctx);
    const marker = el("div", { className: "pr-marker" });
    staff.element.append(marker);
    const drum = el("button", { type: "button", className: "pr-drum" }, el("img", { src: res("drumhead.svg"), alt: "" }));
    const needle = el("img", { className: "pr-needle", src: res("metronome_needle.svg"), alt: "" });
    const weight = el("img", { className: "pr-weight", src: res("metronome_weight.svg"), alt: "" });
    const metronome = el(
      "button",
      { type: "button", className: "pr-metronome" },
      el("img", { src: res("metronome_stand.svg"), alt: "" }),
      el("div", { className: "pr-needle-box" }, needle, weight),
      el("img", { src: res("metronome_front.svg"), alt: "" }),
    );
    const bpmText = el("span", { className: "pr-bpm-text" });
    const up = el("button", { type: "button", className: "pr-bpm-btn", textContent: "▲" });
    const down = el("button", { type: "button", className: "pr-bpm-btn", textContent: "▼" });
    const bpm = el("div", { className: "pr-bpm" }, up, bpmText, down);
    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("ready") });
    const veil = el("div", { className: "pr-veil" }, ready);
    root.append(el("div", { className: "pr-top" }, instruction, score.element), staff.element, el("div", { className: "pr-bottom" }, metronome, drum, bpm), veil);

    let levels: RhythmLevel[] = [];
    let level: RhythmLevel;
    let melodies: string[] = [];
    let sub = 0;
    let tempo = 90;
    let started = false;
    let demo = false;
    let running = false;
    let t0 = 0;
    let times = { starts: [] as number[], total: 0 };
    let answered = 0;
    let wrong = false;
    let blocked = true;
    let raf = 0;
    let metronomeAnim: Animation | null = null;
    let tick = 0;
    const timers: number[] = [];
    const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms));
    const loaded = fetch(res("dataset.json"))
      .then((r) => r.json())
      .then((d: { levels: RhythmLevel[] }) => {
        levels = d.levels;
      });

    const centers = () => staff.notes.map((_, i) => staff.noteX(i));
    const geometry = () => staff.geometry();

    function drawMarker(x: number) {
      const g = geometry();
      marker.style.left = `${g.left + x}px`;
      marker.style.top = `${g.top + 4 * g.lh}px`;
      marker.style.height = `${4 * g.lh}px`;
    }

    /** MultipleStaff.play with the pulse marker; demo plays the drum on each note. */
    function run(isDemo: boolean) {
      cancelAnimationFrame(raf);
      timers.splice(0).forEach(clearTimeout);
      demo = isDemo;
      running = true;
      times = noteTimes(melodies[sub], tempo);
      t0 = performance.now();
      if (isDemo) times.starts.forEach((s) => later(() => demo && playMidi(DRUM, DRUM_MS), s));
      marker.hidden = !level.pulseMarkerVisible;
      const frame = () => {
        const t = performance.now() - t0;
        const g = geometry();
        drawMarker(markerX(t, times.starts, times.total, centers(), g.width));
        if (t < times.total) raf = requestAnimationFrame(frame);
        else {
          running = false;
          marker.hidden = true;
          if (demo) demo = false;
          update();
        }
      };
      raf = requestAnimationFrame(frame);
      update();
    }

    function update() {
      drum.disabled = blocked || demo;
      metronome.disabled = blocked || demo;
      bpmText.textContent = ctx.t("prBpm").replace("%1", String(tempo));
    }

    function startSub() {
      stopMetronome();
      answered = 0;
      wrong = false;
      blocked = false;
      staff.load(melodies[sub]);
      root.dataset.melody = melodies[sub];
      if (started) run(true);
      update();
    }

    function setLevel(i: number) {
      level = levels[i];
      melodies = shuffle([...level.melodies]);
      sub = 0;
      score.set(0, 3);
      instruction.textContent = ctx.t(level.metronomeVisible ? "prMetronome" : "prFollow");
      metronome.hidden = !level.metronomeVisible;
      startSub();
    }

    /** tempoPressed / checkAnswer */
    function tap() {
      if (blocked || demo) return;
      drum.animate([{ scale: "1 1" }, { scale: "1 0.5" }, { scale: "1 1" }], { duration: 100, transformOrigin: "bottom" } as KeyframeAnimationOptions);
      playMidi(DRUM, DRUM_MS);
      if (!running && answered === 0) run(false);
      const x = markerX(performance.now() - t0, times.starts, times.total, centers(), geometry().width);
      answered++;
      if (answered <= staff.notes.length) {
        const ok = onNote(x, staff.noteX(answered - 1), 5 * geometry().lh);
        staff.answer(answered - 1, ok);
        if (!ok) wrong = true;
      }
      if (answered > 1 && !running) {
        wrong = true;
        feedback();
      } else if (answered >= staff.notes.length) feedback();
    }

    function feedback() {
      blocked = true;
      update();
      later(() => {
        stopMetronome();
        if (!wrong) {
          sub++;
          score.set(sub, 3);
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          score.win(() => {
            if (sub >= 3) ctx.bonus.good(() => ctx.nextLevel(), "note");
            else startSub();
          });
        } else {
          ctx.sounds.playFile("core/resource/sounds/crash.wav");
          later(startSub, 1000);
        }
      }, 1000);
    }

    function toggleMetronome() {
      if (metronomeAnim) {
        stopMetronome();
        return;
      }
      if (blocked || demo) return;
      const beat = 60000 / tempo;
      metronomeAnim = needle.parentElement!.animate([{ rotate: "12deg" }, { rotate: "-12deg" }, { rotate: "12deg" }], { duration: 2 * beat, iterations: Infinity });
      const click = () => ctx.sounds.playFile(res("click.wav"));
      click();
      tick = window.setInterval(click, beat);
    }
    function stopMetronome() {
      metronomeAnim?.cancel();
      metronomeAnim = null;
      clearInterval(tick);
    }

    function changeTempo(d: number) {
      if (running) return;
      tempo = Math.min(180, Math.max(50, tempo + d));
      weight.style.translate = `-50% calc(-50% + ${tempo * 0.4 - 36}%)`;
      if (metronomeAnim) {
        stopMetronome();
        toggleMetronome();
      }
      update();
    }

    drum.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      tap();
    });
    metronome.addEventListener("click", toggleMetronome);
    up.addEventListener("click", () => changeTempo(1));
    down.addEventListener("click", () => changeTempo(-1));
    ready.addEventListener("click", () => {
      veil.hidden = true;
      started = true;
      startSub();
    });

    return {
      levelCount: 9,
      ready: loaded,
      setLevel,
      onKey(e) {
        if (!veil.hidden) {
          if (e.key !== "Enter" && e.key !== " ") return false;
          ready.click();
          return true;
        }
        if (e.key === " ") tap();
        else if (e.key === "Enter") !demo && startSub();
        else if (e.key === "Tab" && level.metronomeVisible) toggleMetronome();
        else if (e.key === "ArrowUp") changeTempo(1);
        else if (e.key === "ArrowDown") changeTempo(-1);
        else return false;
        return true;
      },
      destroy() {
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        stopMetronome();
      },
    };
  },
};
