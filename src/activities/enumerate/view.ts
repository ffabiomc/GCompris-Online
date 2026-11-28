// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/enumerate/Enumerate.qml, AnswerArea.qml and
// ItemToEnumerate.qml: fruits fly in to random places (they can be dragged to
// make groups); select a fruit's answer box and type how many there are.

import "./enumerate.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { makeRound, type EnumerateLevel } from "./engine";

const MODE = { AUTOMATIC: 1, OK_BUTTON: 2 } as const;

export const enumerateEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "validateAnswers",
      default: MODE.AUTOMATIC,
      choices: [
        { value: MODE.AUTOMATIC, label: "automatic" },
        { value: MODE.OK_BUTTON, label: "okButton" },
      ],
    },
  ],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as EnumerateLevel[]);
    const res = (f: string) => ctx.asset(`activities/enumerate/resource/${f}`);
    const root = ctx.root;
    root.classList.add("enumerate");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const instruction = el("p", { className: "en-instruction" });
    const answersBox = el("div", { className: "en-answers" });
    const field = el("div", { className: "en-field" });
    const keypad = el("div", { className: "en-keypad" });
    for (let d = 0; d <= 9; d++) {
      const b = el("button", { type: "button", className: "en-key", textContent: String(d) });
      b.addEventListener("click", () => type(String(d)));
      keypad.append(b);
    }
    const ok = el("button", { type: "button", className: "en-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(
      el("img", { className: "en-turtle", src: res("turtle.svg"), alt: "" }),
      field,
      el("div", { className: "en-side" }, answersBox),
      instruction,
      el("div", { className: "en-bottom" }, keypad, ok, score.element),
    );
    instruction.addEventListener("click", () => instruction.classList.toggle("hidden"));

    let level: EnumerateLevel;
    let sub = 0;
    let answers: Record<string, number> = {};
    let user: Record<string, number | undefined> = {};
    let kinds: string[] = [];
    let selected = 0;
    let blocked = false;
    let boxes: HTMLElement[] = [];
    let cancelError = () => {};
    let z = 1;

    const automatic = () => Number(ctx.settings.mode ?? MODE.AUTOMATIC) === MODE.AUTOMATIC;

    function setLevel(i: number) {
      level = levels[i];
      sub = 0;
      const n = level.numberOfItemMax;
      instruction.textContent =
        level.numberOfItemType === 1 ? ctx.t("enUpTo").replace("%1", String(n)) : ctx.t("enGroup").replace("%1", String(level.numberOfItemType)).replace("%2", String(n));
      instruction.classList.remove("hidden");
      round();
    }

    function round() {
      cancelError();
      const r = makeRound(level);
      answers = r.answers;
      kinds = Object.keys(answers);
      user = {};
      selected = 0;
      blocked = false;
      score.set(sub, level.subLevels);
      boxes = kinds.map((k, i) => {
        const b = el("button", { type: "button", className: "en-answer" }, el("img", { src: res(`${k}.svg`), alt: "" }), el("span", { className: "en-value", textContent: "?" }));
        b.addEventListener("click", () => {
          selected = i;
          render();
        });
        return b;
      });
      answersBox.replaceChildren(...boxes);
      // Fruits come from outside the screen to random places.
      field.replaceChildren();
      const w = field.clientWidth;
      const h = field.clientHeight;
      const size = Math.max(44, Math.min(w, h) / 7);
      for (const k of r.items) {
        const img = el("img", { className: "en-fruit", src: res(`${k}.svg`), alt: "", draggable: false });
        img.style.width = `${size}px`;
        img.style.height = `${size}px`;
        img.style.left = `${Math.random() > 0.5 ? -size : w}px`;
        img.style.top = `${Math.random() > 0.5 ? -size : h}px`;
        field.append(img);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            img.style.left = `${Math.random() * Math.max(0, w - size)}px`;
            img.style.top = `${Math.random() * Math.max(0, h - size)}px`;
          }),
        );
        drag(img);
      }
      render();
    }

    function drag(img: HTMLElement) {
      img.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        img.style.transition = "none";
        img.style.zIndex = String(++z);
        instruction.classList.add("hidden");
        const x0 = e.clientX - img.offsetLeft;
        const y0 = e.clientY - img.offsetTop;
        const move = (m: PointerEvent) => {
          img.style.left = `${Math.min(Math.max(0, m.clientX - x0), field.clientWidth - img.offsetWidth)}px`;
          img.style.top = `${Math.min(Math.max(0, m.clientY - y0), field.clientHeight - img.offsetHeight)}px`;
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          img.style.transition = "";
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      });
    }

    function render(states?: Record<string, boolean>) {
      boxes.forEach((b, i) => {
        const k = kinds[i];
        (b.lastElementChild as HTMLElement).textContent = user[k] === undefined ? "?" : String(user[k]);
        b.classList.toggle("selected", i === selected);
        b.classList.toggle("valid", automatic() && user[k] === answers[k]);
        b.classList.toggle("good", states?.[k] === true);
        b.classList.toggle("bad", states?.[k] === false);
      });
      ok.hidden = automatic();
      ok.disabled = blocked || kinds.some((k) => user[k] === undefined);
    }

    function type(d: string) {
      if (blocked) return;
      const k = kinds[selected];
      const was = user[k] === answers[k];
      user[k] = Number(d);
      render();
      if (automatic()) {
        if (!was && user[k] === answers[k]) ctx.sounds.playFile("core/resource/sounds/win.wav");
        if (kinds.every((x) => user[x] === answers[x])) win();
      }
    }

    function win() {
      blocked = true;
      sub++;
      score.set(sub, level.subLevels);
      ctx.sounds.playFile("core/resource/sounds/completetask.wav");
      score.win(() => {
        if (sub >= level.subLevels) ctx.bonus.good(() => ctx.nextLevel(), "smiley");
        else round();
      });
    }

    function check() {
      if (blocked || kinds.some((k) => user[k] === undefined)) return;
      const states = Object.fromEntries(kinds.map((k) => [k, user[k] === answers[k]]));
      render(states);
      if (kinds.every((k) => states[k])) return win();
      blocked = true;
      ctx.sounds.playFile("core/resource/sounds/crash.wav");
      cancelError = flashError(answersBox, () => {
        blocked = false;
        render();
      });
    }

    ok.addEventListener("click", check);

    return {
      levelCount: levels.length,
      setLevel,
      onSettingsChanged: () => render(),
      onKey(e) {
        if (/^[0-9]$/.test(e.key)) {
          type(e.key);
          return true;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          selected = (selected + (e.key === "ArrowDown" ? 1 : -1) + kinds.length) % kinds.length;
          render();
          return true;
        }
        if (e.key === "Enter" && !automatic()) {
          check();
          return true;
        }
        return false;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
