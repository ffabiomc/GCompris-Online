// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/letter-in-word/LetterInWord.qml and
// Card.qml: the plane brings a letter; select the cards whose word has it.

import "./letter_in_word.css";
import { el, shuffle } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import { flashError } from "../../core/error";
import { soundFilenameForChar } from "../../core/voices";
import type { ActivityContext, Engine } from "../../core/types";
import { loadLessons, type LangLesson, type LangWord } from "../lang/data";
import { allCorrect, letterQuestions } from "./engine";

const CASE = { MIXED: 0, UPPER: 1, LOWER: 2 } as const;

export const letterInWordEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "words",
      label: "mode",
      default: 11,
      choices: [
        { value: 11, label: "lwAll" },
        { value: 5, label: "lwFive" },
      ],
    },
    {
      type: "choice",
      key: "letterCase",
      label: "lwCase",
      default: CASE.MIXED,
      choices: [
        { value: CASE.MIXED, label: "lwMixed" },
        { value: CASE.UPPER, label: "lwUpper" },
        { value: CASE.LOWER, label: "lwLower" },
      ],
    },
  ],

  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/braille_fun/resource/${f}`);
    const root = ctx.root;
    root.classList.add("letter-in-word");
    root.style.backgroundImage = `url("${res("hillside.svg")}")`;

    const letter = el("span", { className: "lw-letter" });
    const plane = el("div", { className: "lw-plane" }, el("img", { src: res("plane.svg"), alt: "" }), letter);
    const repeat = el("button", { type: "button", className: "lw-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    const grid = el("div", { className: "lw-grid" });
    const ok = el("button", { type: "button", className: "lw-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(el("div", { className: "lw-sky" }, plane), repeat, el("div", { className: "lw-main" }, el("div", { className: "lw-grid-box" }, grid), el("div", { className: "lw-side" }, ok, score.element)));

    let lessons: LangLesson[] = [];
    let level = 0;
    let words: LangWord[] = [];
    let selected: boolean[] = [];
    let questions: string[] = [];
    let sub = 0;
    let blocked = false;
    let cursor = -1;
    let cancelError = () => {};
    let cards: HTMLButtonElement[] = [];

    const ready = (async () => {
      lessons = (await loadLessons(ctx.asset, getLocale())).lessons.filter((l) => l.words.length > 0);
    })();

    const playLetter = () => ctx.voices.play(`alphabet/${soundFilenameForChar(questions[sub])}`, questions[sub]);

    function fly() {
      plane.classList.remove("fly", "fly-far");
      void plane.offsetWidth;
      plane.classList.add(level <= 1 ? "fly" : "fly-far");
    }

    function setLevel(i: number) {
      level = i;
      cancelError();
      words = shuffle([...lessons[i].words]).slice(0, Number(ctx.settings.words ?? 11));
      questions = letterQuestions(words.map((w) => w.translatedTxt));
      sub = 0;
      cards = words.map((w, k) => {
        const c = el("button", { type: "button", className: "lw-card" }, el("img", { src: ctx.asset(w.image), alt: "" }), el("span", { textContent: w.translatedTxt }));
        c.addEventListener("click", () => toggle(k));
        return c;
      });
      grid.style.setProperty("--count", String(cards.length));
      grid.replaceChildren(...cards);
      question();
    }

    function question() {
      selected = words.map(() => false);
      const q = questions[sub];
      const mode = Number(ctx.settings.letterCase ?? CASE.MIXED);
      const upper = mode === CASE.UPPER || (mode === CASE.MIXED && Math.random() < 0.5);
      letter.textContent = upper ? q.toLocaleUpperCase() : q.toLocaleLowerCase();
      score.set(sub, questions.length);
      blocked = false;
      render();
      fly();
      playLetter();
    }

    function render() {
      cards.forEach((c, k) => {
        c.classList.toggle("selected", selected[k]);
        c.classList.toggle("cursor", k === cursor);
        c.disabled = blocked;
      });
      ok.disabled = blocked;
    }

    function toggle(k: number) {
      if (blocked) return;
      selected[k] = !selected[k];
      if (selected[k]) {
        const c = cards[k];
        c.classList.remove("wiggle");
        void c.offsetWidth;
        c.classList.add("wiggle");
        ctx.voices.play(words[k].voice, words[k].translatedTxt);
      }
      render();
    }

    function check() {
      if (blocked) return;
      blocked = true;
      render();
      if (allCorrect(words.map((w) => w.translatedTxt), selected, questions[sub])) {
        sub++;
        score.set(sub, questions.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= questions.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else question();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(grid, () => {
          blocked = false;
          render();
        });
      }
    }

    ok.addEventListener("click", check);
    repeat.addEventListener("click", () => {
      if (blocked) return;
      playLetter();
      fly();
    });

    return {
      ready,
      get levelCount() {
        return lessons.length;
      },
      setLevel,
      onSettingsChanged() {
        setLevel(level);
      },
      onKey(e) {
        const cols = Math.max(1, Math.round(grid.clientWidth / (cards[0]?.offsetWidth || 1)));
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
        if (moves[e.key] !== undefined) {
          cursor = cursor < 0 ? 0 : (cursor + moves[e.key] + cards.length) % cards.length;
          render();
          return true;
        }
        if (e.key === " " && cursor >= 0) {
          toggle(cursor);
          return true;
        }
        if (e.key === "Enter") {
          check();
          return true;
        }
        if (e.key === "Tab") {
          playLetter();
          return true;
        }
        return false;
      },
      destroy() {
        cancelError();
        ctx.voices.stop();
      },
    };
  },
};
