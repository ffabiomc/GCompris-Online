// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/comparator/Comparator.qml, ComparatorLine.qml
// and ComparatorSign.qml: select a line, then a sign; OK checks all lines.

import "./comparator.css";
import { el } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { decimals, isCorrect, makeLines, type ComparatorLevel, type Line, type Sign } from "./engine";

const SIGNS: Sign[] = ["<", "=", ">"];

export const comparatorEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as ComparatorLevel[]);
    const res = (f: string) => ctx.asset(`activities/comparator/resource/${f}`);
    const root = ctx.root;
    root.classList.add("comparator");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;
    const locale = getLocale().replace("_", "-").split("@")[0];

    const linesBox = el("div", { className: "cp-lines" });
    const arrow = (dir: number) => {
      const b = el("button", { type: "button", className: "cp-arrow" }, el("img", { src: ctx.asset("activities/path_encoding/resource/arrow.svg"), alt: "" }));
      b.style.rotate = `${dir}deg`;
      return b;
    };
    const up = arrow(-90);
    const down = arrow(90);
    const signImg = (s: Sign) => {
      const img = el("img", { src: res(s === "=" ? "equal.svg" : "superior.svg"), alt: s });
      if (s === "<") img.style.rotate = "180deg";
      return img;
    };
    const signButtons = SIGNS.map((s) => {
      const b = el("button", { type: "button", className: "cp-sign" }, signImg(s));
      b.setAttribute("aria-label", s);
      b.addEventListener("click", () => enter(s));
      return b;
    });
    const ok = el("button", { type: "button", className: "cp-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(
      el("div", { className: "cp-main" }, el("div", { className: "cp-arrows" }, up, down), linesBox),
      el("div", { className: "cp-bottom" }, el("div", { className: "cp-signs" }, ...signButtons), ok),
      score.element,
    );

    let level: ComparatorLevel;
    let lines: Line[] = [];
    let selected = 0;
    let signCursor = -1;
    let checked = false;
    let blocked = false;
    let sub = 0;
    let total = 1;
    let fmt: Intl.NumberFormat;

    function setLevel(i: number) {
      level = levels[i];
      sub = 0;
      total = level.random ? (level.numberOfSublevels ?? 1) : 1;
      const d = decimals(level);
      fmt = new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: Math.max(d, 3) });
      start();
    }

    function start() {
      lines = makeLines(level);
      selected = 0;
      checked = false;
      blocked = false;
      score.set(sub, total);
      render();
    }

    function render() {
      linesBox.replaceChildren(
        ...lines.map((l, k) => {
          const row = el(
            "button",
            { type: "button", className: "cp-line" },
            el("span", { className: "cp-number", textContent: fmt.format(l.left) }),
            el("span", { className: "cp-symbol", textContent: l.sign }),
            el("span", { className: "cp-number", textContent: fmt.format(l.right) }),
          );
          const mark = el("img", { className: "cp-mark", alt: "" });
          if (checked && l.sign) mark.src = ctx.asset(`core/resource/${isCorrect(l) ? "apply" : "cancel"}.svg`);
          else mark.style.visibility = "hidden";
          row.append(mark);
          row.classList.toggle("selected", k === selected);
          row.addEventListener("click", () => {
            selected = k;
            render();
          });
          return row;
        }),
      );
      up.hidden = down.hidden = lines.length < 2;
      signButtons.forEach((b, k) => b.classList.toggle("cursor", k === signCursor));
      ok.hidden = !lines.every((l) => l.sign);
      ok.disabled = blocked;
    }

    function enter(s: Sign) {
      if (blocked) return;
      lines[selected].sign = s;
      checked = false;
      render();
    }

    function move(d: number) {
      selected = (selected + d + lines.length) % lines.length;
      render();
    }

    function check() {
      if (blocked || !lines.every((l) => l.sign)) return;
      checked = true;
      if (lines.every(isCorrect)) {
        blocked = true;
        sub++;
        score.set(sub, total);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        render();
        score.win(() => {
          if (sub >= total) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else start();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        render();
      }
    }

    up.addEventListener("click", () => move(-1));
    down.addEventListener("click", () => move(1));
    ok.addEventListener("click", check);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (blocked) return false;
        const keys: Record<string, () => void> = {
          "<": () => enter("<"),
          "=": () => enter("="),
          ">": () => enter(">"),
          ArrowUp: () => move(-1),
          ArrowDown: () => move(1),
          ArrowLeft: () => {
            signCursor = (signCursor + 2) % 3;
            render();
          },
          ArrowRight: () => {
            signCursor = (signCursor + 1) % 3;
            render();
          },
          " ": () => signCursor >= 0 && enter(SIGNS[signCursor]),
          Enter: check,
          Backspace: () => {
            lines[selected].sign = "";
            render();
          },
        };
        const f = keys[e.key];
        if (!f) return false;
        f();
        return true;
      },
      destroy() {},
    };
  },
};
