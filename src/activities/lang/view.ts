// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/lang/Lang.qml, ImageReview.qml, Quiz.qml
// and SpellIt.qml. Each level is a lesson of the word set, in chunks of 12
// words: review them (picture, text, voice), then three quizzes (picture and
// words with pictures, picture only, voice only) and spelling.

import "./lang.css";
import { el, shuffle } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { keyboardRows } from "../hangman/engine";
import { loadLessons, type LangLesson, type LangWord } from "./data";
import { chunks, quizChoices, spellHint } from "./engine";

type Stage = "review" | "quiz1" | "quiz2" | "quiz3" | "spell";
const STAGES: Stage[] = ["review", "quiz1", "quiz2", "quiz3", "spell"];

export const langEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("lang");
    root.style.backgroundImage = `url("${ctx.asset("activities/hangman/resource/background.svg")}")`;

    const category = el("p", { className: "lg-category" });
    const score = createScore();
    const repeat = el("button", { type: "button", className: "lg-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    repeat.setAttribute("aria-label", "♪");
    const stage = el("div", { className: "lg-stage" });
    root.append(el("div", { className: "lg-top" }, category, score.element), stage, repeat);

    let lessons: LangLesson[] = [];
    let contentLocale = "en";
    let parts: LangWord[][] = [];
    let part = 0;
    let current: Stage = "review";
    let words: LangWord[] = [];
    let index = 0;
    let remaining: LangWord[] = [];
    let good: LangWord | null = null;
    let blocked = false;
    let timer = 0;
    let keyHandler: ((e: KeyboardEvent) => boolean) | null = null;

    const ready = (async () => {
      const r = await loadLessons(ctx.asset, getLocale());
      lessons = r.lessons.filter((l) => l.words.length >= 2);
      contentLocale = r.locale;
    })();

    const hasVoice = () => ctx.voices.available();
    const play = (w: LangWord | null) => w && ctx.voices.play(w.voice, w.translatedTxt);

    function setLevel(i: number) {
      const l = lessons[i];
      category.textContent = ctx.t(`lgCat_${l.name}`).replace(/^lgCat_/, "");
      parts = chunks(l.words);
      part = 0;
      startStage("review");
    }

    function startStage(s: Stage): void {
      clearTimeout(timer);
      current = s;
      words = shuffle([...parts[part]]);
      blocked = false;
      keyHandler = null;
      stage.className = `lg-stage ${s}`;
      if (s === "review") return review();
      if (s === "spell") return spell();
      const mode = Number(s.slice(-1));
      // Voice-only quiz without a voice: skip it, as upstream.
      if (mode === 3 && !hasVoice()) return nextStage();
      quiz(mode);
    }

    function nextStage(): void {
      const k = STAGES.indexOf(current);
      if (k < STAGES.length - 1) return startStage(STAGES[k + 1]);
      // markProgress: next chunk, or the lesson is learnt.
      part++;
      if (part < parts.length) startStage("review");
      else ctx.bonus.good(() => ctx.nextLevel(), "smiley");
    }

    // ------------------------------------------------------------ review
    function review() {
      words = parts[part];
      index = 0;
      const img = el("img", { className: "lg-image", alt: "" });
      const text = el("p", { className: "lg-word" });
      const prev = el("button", { type: "button", className: "lg-nav" }, el("img", { src: ctx.asset("core/resource/bar_previous.svg"), alt: "" }));
      const next = el("button", { type: "button", className: "lg-nav" }, el("img", { src: ctx.asset("core/resource/bar_next.svg"), alt: "" }));
      prev.setAttribute("aria-label", ctx.t("previous"));
      next.setAttribute("aria-label", ctx.t("next"));
      const show = () => {
        const w = words[index];
        good = w;
        img.src = ctx.asset(w.image);
        img.classList.remove("appear");
        void img.offsetWidth;
        img.classList.add("appear");
        text.textContent = w.translatedTxt;
        prev.style.visibility = index > 0 ? "visible" : "hidden";
        score.set(index + 1, words.length);
        play(w);
      };
      const go = (d: number) => {
        if (d < 0 && index > 0) index--;
        else if (d > 0 && index < words.length - 1) index++;
        else if (d > 0) return nextStage();
        else return;
        show();
      };
      prev.addEventListener("click", () => go(-1));
      next.addEventListener("click", () => go(1));
      img.addEventListener("click", () => play(words[index]));
      stage.replaceChildren(el("div", { className: "lg-review" }, prev, el("div", { className: "lg-card" }, img, text), next));
      keyHandler = (e) => {
        if (e.key === "ArrowLeft") go(-1);
        else if (["ArrowRight", " ", "Enter"].includes(e.key)) go(1);
        else return false;
        return true;
      };
      show();
    }

    // -------------------------------------------------------------- quiz
    function quiz(mode: number) {
      remaining = shuffle([...words]);
      const total = words.length;
      const img = el("img", { className: "lg-image", alt: "" });
      const list = el("div", { className: "lg-choices" });
      stage.replaceChildren(el("div", { className: "lg-quiz" }, mode === 3 ? el("div") : el("div", { className: "lg-card" }, img), list));
      let cursor = -1;
      const ask = () => {
        good = remaining.pop()!;
        score.set(total - remaining.length - 1, total);
        img.src = ctx.asset(good.image);
        const choices = quizChoices(good, words);
        list.replaceChildren(
          ...choices.map((w) => {
            const b = el("button", { type: "button", className: "lg-choice" });
            if (mode === 1) b.append(el("img", { src: ctx.asset(w.image), alt: "" }));
            b.append(el("span", { textContent: w.translatedTxt }));
            b.addEventListener("click", () => answer(b, w));
            return b;
          }),
        );
        cursor = -1;
        blocked = false;
        play(good);
      };
      const answer = (b: HTMLElement, w: LangWord) => {
        if (blocked || !good) return;
        blocked = true;
        if (w.translatedTxt === good.translatedTxt) {
          b.classList.add("good");
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          score.set(total - remaining.length, total);
          score.win(() => (remaining.length ? ask() : ctx.bonus.good(nextStage, "smiley")));
        } else {
          b.classList.add("bad");
          ctx.sounds.playFile("core/resource/sounds/crash.wav");
          // The word comes back later.
          remaining.unshift(good);
          timer = window.setTimeout(ask, 1000);
        }
      };
      keyHandler = (e) => {
        const buttons = [...list.children] as HTMLElement[];
        if (e.key === "ArrowDown" || e.key === "ArrowRight") cursor = (cursor + 1) % buttons.length;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") cursor = (cursor - 1 + buttons.length) % buttons.length;
        else if ((e.key === " " || e.key === "Enter") && cursor >= 0) {
          buttons[cursor].click();
          return true;
        } else return false;
        buttons.forEach((b, k) => b.classList.toggle("cursor", k === cursor));
        return true;
      };
      ask();
    }

    // ------------------------------------------------------------- spell
    function spell() {
      const list = words;
      let k = 0;
      const hint = el("p", { className: "lg-hint" });
      const img = el("img", { className: "lg-image", alt: "" });
      const answer = el("p", { className: "lg-answer" });
      const ok = el("button", { type: "button", className: "lg-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
      ok.setAttribute("aria-label", ctx.t("ok"));
      const keyboard = el("div", { className: "lg-keyboard" });
      let typed = "";
      const update = () => (answer.textContent = typed);
      const type = (c: string) => {
        if (blocked || !good || typed.length >= good.translatedTxt.length + 1) return;
        typed += c;
        update();
      };
      const back = () => {
        typed = typed.slice(0, -1);
        update();
      };
      const rows = keyboardRows(list.map((w) => w.translatedTxt), contentLocale);
      for (const row of rows) {
        const r = el("div", { className: "lg-row" });
        for (const c of row) {
          const b = el("button", { type: "button", className: "lg-key", textContent: c });
          b.addEventListener("click", () => type(c));
          r.append(b);
        }
        keyboard.append(r);
      }
      const bs = el("button", { type: "button", className: "lg-key back", textContent: "⌫" });
      bs.setAttribute("aria-label", ctx.t("backspace"));
      bs.addEventListener("click", back);
      (keyboard.lastElementChild ?? keyboard).append(bs);
      const ask = () => {
        good = list[k];
        score.set(k, list.length);
        img.src = ctx.asset(good.image);
        hint.textContent = good.translatedTxt[0];
        typed = "";
        update();
        blocked = false;
        play(good);
      };
      const check = () => {
        if (blocked || !good) return;
        if (typed === good.translatedTxt) {
          blocked = true;
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          k++;
          score.set(k, list.length);
          score.win(() => (k < list.length ? ask() : ctx.bonus.good(nextStage, "smiley")));
        } else {
          ctx.sounds.playFile("core/resource/sounds/crash.wav");
          hint.textContent = spellHint(good.translatedTxt, typed);
        }
      };
      ok.addEventListener("click", check);
      stage.replaceChildren(
        el("div", { className: "lg-spell" }, hint, el("div", { className: "lg-card" }, img), el("div", { className: "lg-answer-row" }, answer, ok), keyboard),
      );
      keyHandler = (e) => {
        if (e.key === "Enter") check();
        else if (e.key === "Backspace") back();
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) type(e.key);
        else return false;
        return true;
      };
      ask();
    }

    repeat.addEventListener("click", () => play(good));

    return {
      ready,
      get levelCount() {
        return lessons.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Tab") {
          play(good);
          return true;
        }
        return keyHandler ? keyHandler(e) : false;
      },
      destroy() {
        clearTimeout(timer);
        ctx.voices.stop();
      },
    };
  },
};
