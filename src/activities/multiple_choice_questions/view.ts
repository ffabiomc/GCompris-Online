// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream Multiple_choice_questions.qml: tick the answer (or the
// answers) and press OK; a feedback text may follow, closed by a click.
// Upstream receives its questions from a teacher's server; here the sample
// dataset is used, and a teacher can open a JSON file in the same format
// (upstream Data.qml's "data" array), kept in this browser.

import "./multiple_choice_questions.css";
import { el, shuffle } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import { load, save } from "../../core/storage";
import type { ActivityContext, Engine } from "../../core/types";
import { isRight, parseDataset, SAMPLE, type Question, type QuizLevel } from "./engine";

const KEY = "mcq-dataset";

export const multipleChoiceQuestionsEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("mcq");
    let levels: QuizLevel[] = SAMPLE;
    try {
      const stored = load<unknown>(KEY, null);
      if (stored) levels = parseDataset(stored);
    } catch {
      levels = SAMPLE;
    }

    const instruction = el("div", { className: "mcq-instruction" });
    const list = el("div", { className: "mcq-list" });
    const feedback = el("div", { className: "mcq-feedback" });
    feedback.hidden = true;
    const listArea = el("div", { className: "mcq-area" }, list, feedback);
    const ok = el("button", { type: "button", className: "mcq-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", "OK");
    const score = createScore();
    const fileInput = el("input", { type: "file", accept: ".json,application/json" });
    fileInput.hidden = true;
    const open = el("button", { type: "button", className: "mcq-open" }, el("img", { src: ctx.asset("activities/sketch/resource/fileOpen.svg"), alt: "" }));
    open.setAttribute("aria-label", "JSON");
    open.title = "JSON";
    const side = el("div", { className: "mcq-side" }, open, ok, score.element);
    root.append(instruction, listArea, side, fileInput);

    let level = 0;
    let sub = 0;
    let order: Question[] = [];
    let q: Question;
    let answers: string[] = [];
    let checked: boolean[] = [];
    let current = -1;
    let blocked = true;
    let pendingNext = false;
    let cancelError: (() => void) | null = null;

    function renderList() {
      list.replaceChildren(
        ...answers.map((a, i) => {
          const b = el(
            "button",
            { type: "button", className: `mcq-answer${checked[i] ? " checked" : ""}${i === current ? " current" : ""}` },
            el("span", { className: "mcq-box" }),
            el("span", { className: "mcq-text", textContent: a }),
          );
          b.setAttribute("role", q.mode === "oneAnswer" ? "radio" : "checkbox");
          b.setAttribute("aria-checked", String(checked[i]));
          b.addEventListener("click", () => toggle(i));
          return b;
        }),
      );
    }

    function toggle(i: number) {
      if (blocked) return;
      const on = !checked[i];
      if (q.mode === "oneAnswer") checked = checked.map(() => false);
      checked[i] = on;
      current = i;
      renderList();
    }

    function showQuestion() {
      q = order[sub];
      instruction.textContent = q.question;
      answers = q.shuffleAnswers ? shuffle([...q.answers]) : [...q.answers];
      checked = answers.map(() => false);
      current = -1;
      blocked = false;
      renderList();
    }

    function startLevel() {
      cancelError?.();
      feedback.hidden = true;
      sub = 0;
      const lv = levels[Math.min(level, levels.length - 1)];
      order = lv.shuffle ? shuffle([...lv.subLevels]) : [...lv.subLevels];
      score.set(0, order.length);
      showQuestion();
    }

    function nextSub() {
      sub++;
      if (sub >= order.length) ctx.bonus.good(() => ctx.nextLevel(), "sun");
      else showQuestion();
    }

    function check() {
      if (blocked) return;
      blocked = true;
      const success = isRight(q, answers, checked);
      const text = (success ? q.correctAnswerText : q.wrongAnswerText) ?? "";
      if (text) {
        feedback.textContent = text;
        feedback.hidden = false;
      }
      if (success) {
        score.set(sub + 1, order.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        pendingNext = Boolean(text);
        score.win(() => {
          if (!text) nextSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        if (text) blocked = false;
        else
          cancelError = flashError(listArea, () => {
            cancelError = null;
            blocked = false;
          });
      }
    }

    function hideFeedback() {
      if (feedback.hidden) return;
      feedback.hidden = true;
      if (pendingNext) {
        pendingNext = false;
        nextSub();
      }
    }

    ok.addEventListener("click", check);
    // a click anywhere closes the feedback
    root.addEventListener(
      "click",
      (e) => {
        if (!feedback.hidden) {
          e.stopPropagation();
          hideFeedback();
        }
      },
      true,
    );
    open.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        parseDataset(data);
        save(KEY, data);
        // the shell reads the level count when the activity opens
        location.reload();
      } catch {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
      }
    });

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel(n: number) {
        level = n;
        startLevel();
      },
      onKey(e: KeyboardEvent) {
        if (e.key === "Enter") {
          if (!feedback.hidden) hideFeedback();
          else check();
          return true;
        }
        if (blocked) return false;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          current = (current + (e.key === "ArrowDown" ? 1 : -1) + answers.length) % answers.length;
          renderList();
          return true;
        }
        if (e.key === " " && current >= 0) {
          toggle(current);
          return true;
        }
        return false;
      },
      destroy() {
        cancelError?.();
      },
    };
  },
};
