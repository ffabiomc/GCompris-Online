// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/readingh/Readingh.qml (readingh, and
// readingv with words going top to bottom): the words of the level flash one
// after another, then: was the asked word among them?

import "./reading.css";
import { el } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { Reading } from "./engine";

const RTL = ["ar", "he", "fa", "ur"];

export const readingEngine: Engine = {
  settings: () => [{ type: "range", key: "speed", label: "speed", min: 1, max: 10, default: 5 }],

  create(ctx: ActivityContext) {
    const vertical = ctx.info.options.mode === "readingv";
    const root = ctx.root;
    root.classList.add("reading");
    if (vertical) root.classList.add("vertical");
    root.style.backgroundImage = `url("${ctx.asset("activities/readingh/resource/reading-bg.svg")}")`;

    const list = el("div", { className: "rd-list" });
    const display = el("div", { className: "rd-display" }, list);
    const find = el("p", { className: "rd-find" });
    find.setAttribute("aria-live", "polite");
    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("ready") });
    const yes = el("button", { type: "button", className: "rd-answer", textContent: ctx.t("rdYes") });
    const no = el("button", { type: "button", className: "rd-answer", textContent: ctx.t("rdNo") });
    const answers = el("div", { className: "rd-answers" }, yes, no);
    const score = createScore();
    root.append(display, el("div", { className: "rd-side" }, find, el("div", { className: "rd-buttons" }, ready, answers)), score.element);

    let levels: string[][] = [];
    let reading: Reading;
    let solved = 0;
    let current = -1;
    let hideFrom = 0;
    let timer = 0;
    let blocked = false;
    let items: HTMLElement[] = [];

    const ready$ = (async () => {
      const loc = getLocale();
      list.dir = RTL.includes(loc.slice(0, 2)) ? "rtl" : "ltr";
      for (const name of [...new Set([loc, loc.split(/[_@]/)[0], "en"])]) {
        const r = await fetch(ctx.asset(`activities/wordsgame/resource/default-${name}.json`)).catch(() => null);
        if (!r?.ok) continue;
        const data = await r.json().catch(() => null);
        if (data?.levels) {
          levels = (data.levels as { words: string[] }[]).map((l) => l.words);
          return;
        }
      }
    })();

    function setLevel(i: number) {
      reading = new Reading(levels[i]);
      solved = 0;
      question();
    }

    function question() {
      clearTimeout(timer);
      reading.next();
      score.set(solved, reading.total);
      current = -1;
      hideFrom = 0;
      blocked = false;
      items = reading.shown.map((w) => el("span", { className: "rd-word", textContent: w }));
      list.replaceChildren(...items);
      // Upstream's text: "Check if the word<br/>%1<br/>is displayed", in HTML.
      const [before, after = ""] = ctx.t("rdCheck").split("%1");
      const plain = (s: string) => s.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").trim();
      find.replaceChildren(plain(before), el("strong", { textContent: reading.target }), plain(after));
      ready.hidden = false;
      answers.hidden = true;
      yes.className = no.className = "rd-answer";
      ready.focus();
    }

    function run() {
      if (!ready.hidden) {
        ready.hidden = true;
        timer = window.setTimeout(drop, 100);
      }
    }

    function drop() {
      if (current >= 0) items[current].classList.remove("shown");
      current++;
      if (current >= items.length) {
        answers.hidden = false;
        return;
      }
      const w = items[current];
      w.classList.add("shown");
      // A word past the end of the panel: hide the previous ones to start over.
      const over = vertical ? w.offsetLeft + w.offsetWidth > list.clientWidth || w.offsetLeft < 0 : w.offsetTop + w.offsetHeight > list.clientHeight;
      if (over) {
        for (; hideFrom < current; hideFrom++) items[hideFrom].classList.add("gone");
      }
      timer = window.setTimeout(drop, 5000 / ctx.settings.speed);
    }

    function answer(saw: boolean) {
      if (blocked || answers.hidden) return;
      blocked = true;
      const right = saw === reading.present;
      (saw ? yes : no).classList.add(right ? "good" : "bad");
      if (right) {
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        solved++;
        score.set(solved, reading.total);
        score.win(() => {
          if (solved >= reading.total) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else question();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        timer = window.setTimeout(() => {
          reading.retry();
          question();
        }, 1200);
      }
    }

    ready.addEventListener("click", run);
    yes.addEventListener("click", () => answer(true));
    no.addEventListener("click", () => answer(false));

    return {
      ready: ready$,
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter" && !ready.hidden) {
          run();
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
      },
    };
  },
};
