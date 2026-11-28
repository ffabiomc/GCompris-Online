// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/click_on_letter/ClickOnLetter.qml and
// Carriage.qml (click_on_letter, click_on_letter_up).

import "./click_on_letter.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import { soundFilenameForChar } from "../../core/voices";
import type { ActivityContext, Engine } from "../../core/types";
import { LetterRound, levelFiles, MAX_PER_LINE, prepare, type LetterLevel } from "./engine";

export const clickOnLetterEngine: Engine = {
  create(ctx: ActivityContext) {
    const upper = Boolean(ctx.info.options.upper);
    const res = (f: string) => ctx.asset(`activities/click_on_letter/resource/${f}`);
    const root = ctx.root;
    root.classList.add("click-letter");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const letter = el("span", { className: "cl-letter" });
    const repeat = el("button", { type: "button", className: "cl-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    repeat.setAttribute("aria-label", "🔊");
    const train = el("div", { className: "cl-train" });
    const score = createScore();
    score.element.classList.add("cl-score");
    root.append(el("div", { className: "cl-question" }, letter, repeat), train, score.element);

    let levels: LetterLevel[] = [];
    let round: LetterRound;
    let blocked = false;
    let cancelError = () => {};

    const ready = (async () => {
      for (const f of levelFiles(getLocale())) {
        const r = await fetch(res(f)).catch(() => null);
        if (!r?.ok) continue;
        try {
          levels = prepare(await r.json(), upper, getLocale());
          if (levels.length) return;
        } catch {
          /* next file */
        }
      }
    })();

    function setLevel(i: number) {
      cancelError();
      round = new LetterRound(levels[i]);
      score.set(0, round.questions.length);
      const rows: HTMLElement[] = [];
      // Upstream puts 6 carriages per line; a phone held upright has room for 3.
      const perLine = matchMedia("(max-aspect-ratio: 1/1)").matches ? 3 : MAX_PER_LINE;
      const lines = Math.ceil(round.carriages.length / perLine);
      train.style.setProperty("--lines", String(lines));
      train.style.setProperty("--per-line", String(perLine));
      for (let start = 0; start < round.carriages.length; start += perLine) {
        const row = el("div", { className: "cl-row" });
        if (start === 0) row.append(el("img", { className: "cl-engine", src: res("engine.svg"), alt: "" }));
        round.carriages.slice(start, start + perLine).forEach((c, k) => {
          const b = el("button", { type: "button", className: "cl-carriage" }, el("img", { src: res("carriage.svg"), alt: "" }), el("span", { textContent: c }));
          b.setAttribute("aria-label", c);
          b.addEventListener("click", () => choose(start + k, b));
          row.append(b);
        });
        rows.push(el("div", { className: "cl-line" }, row, el("div", { className: "cl-rail" })));
      }
      train.replaceChildren(...rows);
      train.querySelectorAll<HTMLElement>(".cl-rail").forEach((r) => (r.style.backgroundImage = `url("${res("railway.svg")}")`));
      ask();
    }

    function ask() {
      blocked = false;
      const voice = ctx.voices.available();
      letter.textContent = round.current;
      letter.hidden = voice;
      repeat.hidden = !voice;
      if (voice) say();
    }

    function say() {
      ctx.voices.play(`alphabet/${soundFilenameForChar(round.current)}`, round.current);
    }
    repeat.addEventListener("click", say);

    function choose(k: number, b: HTMLElement) {
      if (blocked) return;
      if (round.answer(k)) {
        blocked = true;
        score.set(round.index, round.questions.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (round.done) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else ask();
        });
      } else {
        blocked = true;
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(b, () => (blocked = false));
      }
    }

    return {
      ready,
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Tab" && !repeat.hidden) {
          say();
          return true;
        }
        // Typing the letter is a shortcut for clicking its carriage.
        if (e.key.length === 1 && !blocked) {
          const typed = upper ? e.key.toLocaleUpperCase() : e.key.toLocaleLowerCase();
          const k = round.carriages.indexOf(typed);
          if (k >= 0) {
            (train.querySelectorAll<HTMLElement>(".cl-carriage")[k]).click();
            return true;
          }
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
