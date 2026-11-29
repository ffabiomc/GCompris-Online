// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/morse_code/MorseCode.qml, FirstScreen.qml
// and MorseMap.qml. The introduction and the map reuse the braille styles,
// as upstream reuses the braille images.

import "../braille/braille.css";
import "./morse_code.css";
import { el, shuffle } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { dots, feedbackValue, isCorrect, maxLength, MIDDLE_DOT, normalizeInput, questionValue, soundSequence, TABLE, type MorseLevel } from "./engine";

const SPACE = "␣";
const BACKSPACE = "⌫";
const ALPHA_ROWS = ["0123456789", "ABCDEFGHIJKLM", "NOPQRSTUVWXYZ"];

export const morseCodeEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as MorseLevel[]);
    const res = (f: string) => ctx.asset(`activities/morse_code/resource/${f}`);
    const braille = (f: string) => ctx.asset(`activities/braille_alphabets/resource/${f}`);
    const root = ctx.root;
    root.classList.add("morse-code");
    root.style.backgroundImage = `url("${braille("background.svg")}")`;
    const touch = matchMedia("(pointer: coarse)").matches;

    const question = el("p", { className: "mc-question" });
    const input = el("input", { className: "mc-input", type: "text", autocomplete: "off", spellcheck: false });
    input.setAttribute("autocapitalize", "characters");
    if (touch) input.inputMode = "none";
    const feedback = el("p", { className: "mc-feedback" });
    const led = el("div", { className: "mc-led" }, el("img", { className: "off", src: res("ledOff.svg"), alt: "" }), el("img", { className: "on", src: res("ledOn.svg"), alt: "" }));
    const tool = (src: string, label: string) => {
      const b = el("button", { type: "button", className: "mc-tool" }, el("img", { src, alt: "" }));
      b.setAttribute("aria-label", label);
      return b;
    };
    const repeat = tool(ctx.asset("core/resource/bar_repeat.svg"), ctx.t("repeat"));
    const hint = tool(ctx.asset("core/resource/bar_hint.svg"), ctx.t("hint"));
    const mapButton = tool(res("morseButton.svg"), "Morse");
    const ok = tool(ctx.asset("core/resource/bar_ok.svg"), ctx.t("ok"));
    const score = createScore();
    const keyboard = el("div", { className: "mc-keyboard" });
    root.append(
      question,
      el("div", { className: "mc-fields" }, el("div", { className: "mc-input-box" }, input), feedback),
      el("div", { className: "mc-tools" }, led, repeat, hint, mapButton, ok, score.element),
      keyboard,
    );

    // MorseMap.qml
    const card = (c: string) => el("div", { className: "mc-card" }, el("span", { textContent: dots(TABLE[c]) }), el("b", { textContent: c }));
    const map = el("div", { className: "br-chart mc-map" });
    const closeMap = el("button", { type: "button", className: "dialog-close" });
    closeMap.setAttribute("aria-label", ctx.t("close"));
    map.append(closeMap, el("div", { className: "br-chart-grid mc-grid" }, ...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(card)), el("div", { className: "br-chart-grid mc-grid" }, ...[..."1234567890"].map(card)));
    root.append(map);
    closeMap.addEventListener("click", () => {
      map.classList.remove("open");
      focusInput();
    });
    mapButton.addEventListener("click", () => {
      map.classList.add("open");
      closeMap.focus();
    });

    // FirstScreen.qml
    const intro = el("div", { className: "br-intro" });
    intro.style.backgroundImage = `url("${braille("intro_bg.svg")}")`;
    const start = el("button", { type: "button", className: "br-start" }, el("span", { textContent: ctx.t("msStart") }), el("img", { src: braille("tux_braille.svg"), alt: "" }));
    intro.append(
      el("h2", { textContent: ctx.t("msTitle") }),
      el("div", { className: "br-intro-body" }, el("img", { className: "mc-intro-key", src: res("morseButton.svg"), alt: "" }), el("div", {}, ...`${ctx.t("msIntro1")}\n${ctx.t("msIntro2")}`.split("\n").map((t) => el("p", { textContent: t })))),
      start,
    );
    root.append(intro);
    const closeIntro = () => {
      intro.remove();
      focusInput();
      if (level?.audioMode) delay = window.setTimeout(play, 1000);
    };
    start.addEventListener("click", closeIntro);

    let level: MorseLevel;
    let values: string[] = [];
    let sub = 0;
    let blocked = false;
    let cancelError = () => {};
    let delay = 0;
    let playing: number[] = [];
    let builtFor: boolean | null = null;

    const focusInput = () => {
      if (!touch && !intro.isConnected) input.focus();
    };

    function buildKeyboard() {
      if (builtFor === level.toAlpha) return;
      builtFor = level.toAlpha;
      const rows = level.toAlpha ? [...ALPHA_ROWS.slice(0, 2), ALPHA_ROWS[2] + SPACE + BACKSPACE].map((r) => [...r]) : [[MIDDLE_DOT, "-", SPACE, BACKSPACE]];
      keyboard.classList.toggle("morse", !level.toAlpha);
      keyboard.replaceChildren(
        ...rows.map((r) =>
          el(
            "div",
            { className: "mc-row" },
            ...r.map((k) => {
              const b = el("button", { type: "button", className: "mc-key", textContent: k });
              b.addEventListener("pointerdown", (e) => e.preventDefault());
              b.addEventListener("click", () => key(k));
              return b;
            }),
          ),
        ),
      );
    }

    function key(k: string) {
      if (blocked) return;
      const s = input.selectionStart ?? input.value.length;
      const e = input.selectionEnd ?? s;
      if (k === BACKSPACE) {
        if (s !== e) setText(input.value.slice(0, s) + input.value.slice(e), s);
        else if (s > 0) setText(input.value.slice(0, s - 1) + input.value.slice(s), s - 1);
      } else setText(input.value.slice(0, s) + (k === SPACE ? " " : k) + input.value.slice(e), s + 1);
      focusInput();
    }

    function setText(text: string, caret: number) {
      const t = normalizeInput(text, level.toAlpha).slice(0, maxLength(level, values[sub]));
      input.value = t;
      const c = Math.min(caret, t.length);
      input.setSelectionRange(c, c);
      updateFeedback();
    }

    function updateFeedback() {
      const v = feedbackValue(input.value, level.toAlpha);
      feedback.textContent = ctx.t(level.toAlpha ? "msMorseValue" : "msAlphaValue").replace("%1", v);
    }

    input.addEventListener("input", () => {
      const caret = input.selectionStart ?? input.value.length;
      const before = input.value.length;
      setText(input.value, caret);
      input.setSelectionRange(caret - (before - input.value.length), caret - (before - input.value.length));
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        check();
      }
    });

    function stopSounds() {
      clearTimeout(delay);
      for (const t of playing) clearTimeout(t);
      playing = [];
      led.classList.remove("lit");
      repeat.disabled = false;
    }

    /** Repeat button: the LED blinks with each sound. */
    function play() {
      stopSounds();
      repeat.disabled = true;
      let t = 0;
      for (const s of soundSequence(values[sub])) {
        if (s === "silence") t += 500;
        else {
          const on = s === "dot" ? 100 : 300;
          playing.push(
            window.setTimeout(() => {
              led.classList.add("lit");
              ctx.sounds.playFile(`activities/morse_code/resource/${s}.wav`);
            }, t),
            window.setTimeout(() => led.classList.remove("lit"), t + on),
          );
          t += 500;
        }
      }
      playing.push(window.setTimeout(() => (repeat.disabled = false), t));
    }
    repeat.addEventListener("click", play);

    function setLevel(i: number) {
      stopSounds();
      cancelError();
      level = levels[i];
      values = level.values[0] === "_random_" ? shuffle([...level.values[1]]) : [...level.values[1]];
      sub = 0;
      buildKeyboard();
      led.hidden = repeat.hidden = !level.audioMode;
      startSub();
    }

    function startSub() {
      stopSounds();
      blocked = false;
      input.value = "";
      input.disabled = false;
      ok.disabled = false;
      score.set(sub, values.length);
      const q = ctx.tr(level.question as Record<string, string>);
      question.textContent = q.includes("%1") ? q.replace("%1", questionValue(values[sub])) : q;
      updateFeedback();
      focusInput();
      if (level.audioMode && !intro.isConnected) delay = window.setTimeout(play, 1000);
    }

    function check() {
      if (blocked || intro.isConnected) return;
      blocked = true;
      ok.disabled = true;
      stopSounds();
      if (isCorrect(input.value, level, values[sub])) {
        sub++;
        score.set(sub, values.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= values.length) ctx.bonus.good(() => ctx.nextLevel(), "tux");
          else startSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(input.parentElement as HTMLElement, () => {
          blocked = false;
          ok.disabled = false;
          focusInput();
        });
      }
    }
    ok.addEventListener("click", check);
    hint.addEventListener("click", () => {
      feedback.classList.toggle("hidden");
      focusInput();
    });

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (intro.isConnected) {
          if (e.key === "Enter") closeIntro();
          else return false;
          return true;
        }
        if (map.classList.contains("open") && e.key === "Escape") {
          closeMap.click();
          return true;
        }
        if (e.key === "Enter") check();
        else return false;
        return true;
      },
      destroy() {
        stopSounds();
        cancelError();
      },
    };
  },
};

