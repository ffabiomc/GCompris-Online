// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/missing-letter/MissingLetter.qml: find the
// missing letter of the word under the picture (one level per lesson).

import "./missing_letter.css";
import { el } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import { soundFilenameForChar } from "../../core/voices";
import type { ActivityContext, Engine } from "../../core/types";
import { loadLessons, type LangLesson } from "../lang/data";
import { lessonQuestions, type MissingQuestion } from "./engine";

export const missingLetterEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("missing-letter");
    root.style.backgroundImage = `url("${ctx.asset("activities/missing-letter/resource/background.svg")}")`;

    const buttons = el("div", { className: "ml-buttons" });
    const image = el("img", { className: "ml-image", alt: "" });
    const text = el("p", { className: "ml-text" });
    text.setAttribute("aria-live", "polite");
    const holder = el("div", { className: "ml-holder" }, el("div", { className: "ml-image-box" }, image), text);
    const score = createScore();
    const repeat = el("button", { type: "button", className: "ml-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    root.append(score.element, el("div", { className: "ml-area" }, el("div", { className: "ml-question" }, buttons, holder)), repeat);

    let lessons: LangLesson[] = [];
    let locale = "en";
    let questions: MissingQuestion[] = [];
    let index = 0;
    let blocked = false;
    let timer = 0;

    const ready = (async () => {
      const r = await loadLessons(ctx.asset, getLocale());
      lessons = r.lessons.filter((l) => l.words.length > 0);
      locale = r.locale;
    })();

    const playWord = () => {
      const w = questions[index]?.word;
      if (w) ctx.voices.play(w.voice, w.translatedTxt);
    };

    function setLevel(i: number) {
      clearTimeout(timer);
      questions = lessonQuestions(lessons[i].words, i, locale);
      index = 0;
      show();
    }

    function show() {
      const q = questions[index];
      score.set(index, questions.length);
      image.src = ctx.asset(q.word.image);
      text.textContent = q.masked;
      text.classList.remove("found");
      blocked = false;
      buttons.style.setProperty("--count", String(q.choices.length));
      buttons.replaceChildren(
        ...q.choices.map((c) => {
          const b = el("button", { type: "button", className: "ml-choice", textContent: c });
          b.addEventListener("click", () => choose(c, b));
          return b;
        }),
      );
      playWord();
    }

    function choose(c: string, b?: HTMLElement) {
      const q = questions[index];
      if (blocked) return;
      if (c !== q.answer) {
        if (b) {
          b.classList.remove("bad");
          void b.offsetWidth;
          b.classList.add("bad");
        }
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        return;
      }
      blocked = true;
      b?.classList.add("good");
      ctx.sounds.playFile("core/resource/sounds/completetask.wav");
      ctx.voices.play(`alphabet/${soundFilenameForChar(c)}`, c);
      text.textContent = q.clear;
      text.classList.add("found");
      score.set(index + 1, questions.length);
      score.win(() => {});
      timer = window.setTimeout(() => {
        index++;
        if (index >= questions.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
        else show();
      }, 2000);
    }

    repeat.addEventListener("click", playWord);

    return {
      ready,
      get levelCount() {
        return lessons.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Tab") {
          playWord();
          return true;
        }
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          // Typing the right letter answers too (wrong letters are ignored, as upstream).
          const q = questions[index];
          if (q && e.key === q.answer) choose(e.key, [...buttons.children].find((b) => b.textContent === e.key) as HTMLElement);
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
        ctx.voices.stop();
      },
    };
  },
};
