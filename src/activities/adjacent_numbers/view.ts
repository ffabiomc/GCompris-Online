// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/adjacent_numbers/Adjacent_numbers.qml,
// DraggableTile.qml and DroppableTile.qml: drag numbers into the "?" tiles
// (or tap a number to fill the first empty tile; tap a filled tile to empty it).

import "./adjacent_numbers.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { makeQuestion, subLevelStarts, titleKind, validLevel, type AdjacentLevel, type Question } from "./engine";

const MODE = { AUTOMATIC: 1, OK_BUTTON: 2 } as const;

export const adjacentNumbersEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "answerMode",
      label: "validateAnswers",
      default: MODE.AUTOMATIC,
      choices: [
        { value: MODE.AUTOMATIC, label: "automatic" },
        { value: MODE.OK_BUTTON, label: "okButton" },
      ],
    },
  ],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as AdjacentLevel[]).filter(validLevel);
    const root = ctx.root;
    root.classList.add("adjacent");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const title = el("p", { className: "an-title" });
    const question = el("div", { className: "an-question" });
    const proposals = el("div", { className: "an-proposals" });
    const ok = el("button", { type: "button", className: "an-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(title, question, proposals, el("div", { className: "an-bottom" }, ok, score.element));

    let level: AdjacentLevel;
    let starts: number[] = [];
    let sub = 0;
    let q: Question;
    let pupil: (string | null)[] = [];
    let states: ("" | "right" | "wrong")[] = [];
    let blocked = false;

    const automatic = () => (ctx.settings.answerMode ?? MODE.AUTOMATIC) === MODE.AUTOMATIC;

    function setLevel(i: number) {
      level = levels[i];
      starts = subLevelStarts(level);
      sub = 0;
      const n = level.indicesToGuess.length;
      const key = { prev: "anPrev", next: "anNext", middle: "anMiddle", missing: "anMissing" }[titleKind(level)];
      title.textContent = ctx.t(`${key}|${Math.min(n, 10)}`).replace("%n", String(n));
      start();
    }

    function start() {
      q = makeQuestion(level, starts[sub]);
      pupil = [...q.shown];
      states = q.shown.map(() => "");
      blocked = false;
      score.set(sub, starts.length);
      proposals.replaceChildren(
        ...q.propositions.map((v) => {
          const t = el("button", { type: "button", className: "an-tile an-proposal", textContent: v });
          dragSource(t, v);
          t.addEventListener("click", () => fillFirst(v));
          return t;
        }),
      );
      render();
    }

    function render() {
      question.style.setProperty("--count", String(pupil.length));
      question.replaceChildren(
        ...pupil.map((v, i) => {
          const editable = q.shown[i] === null;
          const t = el("button", { type: "button", className: "an-tile an-slot", textContent: v ?? "?" });
          t.dataset.index = String(i);
          t.classList.toggle("fixed", !editable);
          t.classList.toggle("empty", editable && v === null);
          t.classList.toggle("answered", editable && v !== null);
          if (states[i]) t.classList.add(states[i]);
          t.disabled = !editable || blocked;
          t.addEventListener("click", () => {
            if (!editable || blocked || v === null) return;
            pupil[i] = null;
            states[i] = "";
            render();
          });
          return t;
        }),
      );
      const complete = pupil.every((v) => v !== null);
      ok.hidden = automatic() || !complete;
      ok.disabled = blocked;
    }

    function put(i: number, v: string) {
      if (blocked || q.shown[i] !== null) return;
      pupil[i] = v;
      states[i] = "";
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
      if (automatic() && pupil.every((x) => x !== null)) check();
    }

    function fillFirst(v: string) {
      const i = pupil.indexOf(null);
      if (i >= 0) put(i, v);
    }

    function check() {
      if (blocked || pupil.some((v) => v === null)) return;
      blocked = true;
      states = pupil.map((v, i) => (q.shown[i] !== null ? "" : v === q.answer[i] ? "right" : "wrong"));
      if (pupil.every((v, i) => v === q.answer[i])) {
        sub++;
        score.set(sub, starts.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        render();
        score.win(() => {
          if (sub >= starts.length) ctx.bonus.good(() => ctx.nextLevel(), "smiley");
          else start();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        render();
        window.setTimeout(() => {
          blocked = false;
          render();
        }, 1000);
      }
    }

    /** Drag a proposal (mouse or finger) and drop it on a "?" tile. */
    function dragSource(t: HTMLElement, v: string) {
      t.addEventListener("pointerdown", (e) => {
        if (blocked) return;
        const x0 = e.clientX;
        const y0 = e.clientY;
        let ghost: HTMLElement | null = null;
        const move = (m: PointerEvent) => {
          if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) > 6) {
            ghost = t.cloneNode(true) as HTMLElement;
            ghost.classList.add("an-ghost");
            const r = t.getBoundingClientRect();
            ghost.style.width = `${r.width}px`;
            ghost.style.height = `${r.height}px`;
            document.body.append(ghost);
          }
          if (ghost) {
            ghost.style.left = `${m.clientX}px`;
            ghost.style.top = `${m.clientY}px`;
          }
        };
        const up = (u: PointerEvent) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          if (!ghost) return;
          ghost.remove();
          const target = document.elementFromPoint(u.clientX, u.clientY)?.closest(".an-slot") as HTMLElement | null;
          if (target && question.contains(target)) put(Number(target.dataset.index), v);
          // Swallow the click that follows a drag.
          t.addEventListener("click", (c) => c.stopImmediatePropagation(), { capture: true, once: true });
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      });
    }

    ok.addEventListener("click", check);

    return {
      levelCount: levels.length,
      setLevel,
      onSettingsChanged: render,
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        if (e.key === "Backspace") {
          for (let i = pupil.length - 1; i >= 0; i--)
            if (q.shown[i] === null && pupil[i] !== null) {
              pupil[i] = null;
              states[i] = "";
              render();
              break;
            }
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
