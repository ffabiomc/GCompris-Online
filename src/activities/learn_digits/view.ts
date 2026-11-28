// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/learn_digits/Learn_digits.qml.

import "./learn_digits.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import { soundFilenameForChar } from "../../core/voices";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { LearnDigitsRound, type LearnDigitsDataset } from "./engine";

const RES = "activities/learn_digits/resource/";
const MODE = { DIGITS: 1, DOTS: 2, FINGERS: 3 } as const;

export const learnDigitsEngine: Engine = {
  settings: (info) =>
    info.options.operationMode
      ? []
      : [
          {
            type: "choice",
            key: "mode",
            label: "digitsRepresentation",
            default: MODE.DIGITS,
            choices: [
              { value: MODE.DIGITS, label: "arabicNumerals" },
              { value: MODE.DOTS, label: "dots" },
              { value: MODE.FINGERS, label: "fingers" },
            ],
          },
          { type: "toggle", key: "voicesEnabled", label: "enableVoices", default: 1 },
        ],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const operationMode = Boolean(ctx.info.options.operationMode);
    const datasets = levelFiles.flatMap((f) => f.data as LearnDigitsDataset[]);
    const root = ctx.root;
    root.classList.add("learn-digits");
    root.style.backgroundImage = `url("${ctx.asset("activities/learn_digits/hillside.svg")}")`;

    let round: LearnDigitsRound;
    let circles: HTMLButtonElement[] = [];
    let filled: boolean[] = [];
    let selected = -1;
    let locked = true;
    let cancelError = () => {};

    const questionText = el("div", { className: "ld-question-text" });
    const questionImage = el("img", { className: "ld-question-image", alt: "" });
    const repeat = el("button", { type: "button", className: "ld-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    repeat.setAttribute("aria-label", "🔊");
    const question = el("div", { className: "ld-question" }, repeat, questionText, questionImage);
    question.setAttribute("aria-live", "polite");
    const score = createScore();
    const ok = el("button", { type: "button", className: "ld-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const scoreArea = el("div", { className: "ld-score-area" }, ok, score.element);
    const top = el("div", { className: "ld-top" }, question, scoreArea);
    const circlesRow = el("div", { className: "ld-circles" });
    circlesRow.setAttribute("role", "group");
    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("ready") });
    root.append(top, circlesRow, ready);

    const answer = () => filled.filter(Boolean).length;
    const voicesOn = () => !operationMode && Boolean(ctx.settings.voicesEnabled) && ctx.voices.available();

    function sayQuestion() {
      if (!voicesOn()) return;
      const text = round.questionText;
      ctx.voices.play(`alphabet/${soundFilenameForChar(text)}`, text);
    }
    repeat.addEventListener("click", () => !locked && !ctx.voices.isPlaying() && sayQuestion());

    function toggle(i: number) {
      if (locked) return;
      filled[i] = !filled[i];
      circles[i].classList.toggle("filled", filled[i]);
      circles[i].setAttribute("aria-pressed", String(filled[i]));
    }

    function select(i: number) {
      selected = i;
      circles.forEach((c, j) => c.classList.toggle("selected", j === i));
      circles[i]?.focus({ preventScroll: true });
    }

    function buildCircles(count: number) {
      circlesRow.replaceChildren();
      filled = Array(count).fill(false);
      circles = filled.map((_, i) => {
        const c = el("button", { type: "button", className: "ld-circle" });
        c.setAttribute("aria-pressed", "false");
        c.setAttribute("aria-label", String(i + 1));
        c.addEventListener("click", () => {
          select(i);
          toggle(i);
        });
        circlesRow.append(c);
        return c;
      });
      layoutCircles();
    }

    // Like circlesArea.itemWidth upstream: min(length / (count + 1), thickness * 0.9).
    function layoutCircles() {
      const n = circles.length;
      if (!n) return;
      const vertical = getComputedStyle(circlesRow).flexDirection === "column";
      const length = vertical ? circlesRow.clientHeight : circlesRow.clientWidth;
      const thickness = vertical ? circlesRow.clientWidth : circlesRow.clientHeight;
      const size = Math.max(24, Math.min(length / (n + 1), thickness * 0.9));
      circlesRow.style.setProperty("--size", `${size}px`);
    }
    const resize = new ResizeObserver(layoutCircles);
    resize.observe(circlesRow);

    function showQuestion() {
      filled = filled.map(() => false);
      circles.forEach((c) => {
        c.classList.remove("filled");
        c.setAttribute("aria-pressed", "false");
      });
      const mode = operationMode ? MODE.DIGITS : ctx.settings.mode ?? MODE.DIGITS;
      const text = round.questionText;
      questionText.textContent = text;
      questionImage.hidden = mode === MODE.DIGITS;
      questionText.hidden = mode !== MODE.DIGITS;
      if (mode !== MODE.DIGITS) {
        questionImage.src = ctx.asset(`${RES}${mode === MODE.DOTS ? "dots" : "hands"}-${text}.svg`);
        questionImage.alt = text;
      }
      repeat.hidden = !voicesOn();
      locked = false;
      ok.disabled = false;
      sayQuestion();
    }

    function setLevel(index: number) {
      cancelError();
      round = new LearnDigitsRound(datasets[index]);
      buildCircles(datasets[index].circlesModel);
      score.set(0, round.total);
      selected = -1;
      locked = true;
      ready.hidden = false;
      root.classList.remove("playing");
      ready.focus();
    }

    function start() {
      ready.hidden = true;
      root.classList.add("playing");
      showQuestion();
    }

    function check() {
      if (locked) return;
      locked = true;
      ok.disabled = true;
      const current = round;
      if (round.submit(answer())) {
        score.set(round.solved, round.total);
        ctx.sounds.play("good");
        score.win(() => {
          if (current !== round) return;
          if (round.done) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else {
            round.pick();
            showQuestion();
          }
        });
      } else {
        ctx.sounds.play("bad");
        // Upstream keeps the same question and the filled circles after an error.
        cancelError = flashError(circlesRow, () => {
          locked = false;
          ok.disabled = false;
        });
      }
    }

    ready.addEventListener("click", start);
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return datasets.length;
      },
      setLevel,
      onSettingsChanged() {
        if (ready.hidden && !locked) showQuestion();
      },
      onKey(e) {
        if (!ready.hidden) {
          if (e.key === "Enter" || e.key === " ") {
            start();
            return true;
          }
          return false;
        }
        if (locked) return e.key === "Enter" || e.key === " ";
        const n = circles.length;
        switch (e.key) {
          case "ArrowRight":
          case "ArrowDown":
            select(selected < n - 1 ? selected + 1 : 0);
            return true;
          case "ArrowLeft":
          case "ArrowUp":
            select(selected > 0 ? selected - 1 : n - 1);
            return true;
          case " ":
            if (selected >= 0) toggle(selected);
            return true;
          case "Enter":
            check();
            return true;
          case "Tab":
            if (!voicesOn()) return false;
            sayQuestion();
            return true;
        }
        return false;
      },
      destroy() {
        resize.disconnect();
        cancelError();
      },
    };
  },
};
