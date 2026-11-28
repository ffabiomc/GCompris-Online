// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/frieze/Frieze.qml and TokenFrieze.qml:
// pick tokens to copy the frieze (or complete it, or copy it from memory).

import "./frieze.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { EMPTY, createFrieze, type FriezeLevel, type FriezeSubLevel } from "./engine";

const SVG: Record<string, string> = { e: "empty", s: "square", t: "triangle", c: "circle", f: "star" };
const PALETTE: Record<string, string> = { R: "#da4343", G: "#52d460", B: "#48cbdf", Y: "#f1c43c" };
const DARK: Record<string, string> = { R: "#8a2828", G: "#3c7942", B: "#34747e", Y: "#9b7c17" };

export const friezeEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as FriezeLevel[]);
    const svgDir = "activities/frieze/resource/svg/";
    const root = ctx.root;
    root.classList.add("frieze");
    root.style.backgroundImage = `url("${ctx.asset("activities/crane/resource/background.svg")}")`;

    const instruction = el("p", { className: "fr-instruction" });
    const solution = el("div", { className: "fr-flow solution" });
    const answer = el("div", { className: "fr-flow answer" });
    const tokensBox = el("div", { className: "fr-tokens" });
    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("frReady") });
    const hint = el("button", { type: "button", className: "fr-tool" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", ctx.t("hint"));
    const cancel = el("button", { type: "button", className: "fr-tool" }, el("img", { src: ctx.asset("core/resource/cancel.svg"), alt: "" }));
    cancel.setAttribute("aria-label", ctx.t("backspace"));
    const ok = el("button", { type: "button", className: "fr-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(
      instruction,
      el("div", { className: "fr-boards" }, solution, answer),
      el("div", { className: "fr-bottom" }, el("div", { className: "fr-tools" }, hint, cancel), tokensBox, ready, el("div", { className: "fr-end" }, ok, score.element)),
    );

    // Shapes as SVG text, coloured by replacing the placeholder colours.
    const svgText = new Map<string, string>();
    const loaded = Promise.all(
      Object.values(SVG).flatMap((n) => (n === "empty" ? [n] : [n, `${n}-small`])).map(async (n) => svgText.set(n, await (await fetch(ctx.asset(`${svgDir}${n}.svg`))).text())),
    );

    let level: FriezeLevel;
    let subs: FriezeSubLevel[] = [];
    let sub = 0;
    let tokens: string[] = [];
    let sol: string[] = [];
    let ans: string[] = [];
    let blocked = false;
    let memorize = false;
    let cursor = 0;
    let cancelError = () => {};

    function tokenEl(content: string, shown = true): HTMLElement {
      const t = el("span", { className: "fr-token" });
      if (!shown) return t;
      const [shape, color, size] = content;
      const name = shape === "e" ? "empty" : size === "b" ? SVG[shape] : `${SVG[shape]}-small`;
      const text = (svgText.get(name) ?? "").replace("burlywood", PALETTE[color]).replace("brown", DARK[color]);
      t.append(el("img", { src: `data:image/svg+xml;utf8,${encodeURIComponent(text)}`, alt: "" }));
      if (shape !== "e") t.append(el("img", { className: "fr-char", src: ctx.asset(`${svgDir}${color}.svg`), alt: "" }));
      return t;
    }

    function setLevel(i: number) {
      level = levels[i];
      instruction.textContent = ctx.tr(level.title as never);
      subs = [...level.subLevels];
      if (level.shuffle) subs.sort(() => Math.random() - 0.5);
      sub = 0;
      start();
    }

    function start() {
      cancelError();
      const f = createFrieze(level, subs[sub]);
      tokens = f.tokens;
      sol = f.solution;
      ans = [];
      blocked = false;
      cursor = 0;
      memorize = level.hidden;
      score.set(sub, subs.length);
      root.style.setProperty("--count", String(sol.length));
      render();
    }

    function render(full = false) {
      solution.hidden = !memorize && level.hidden;
      solution.replaceChildren(...sol.map((t, i) => tokenEl(t, full || i < level.shown)));
      answer.replaceChildren(...sol.map((_, i) => tokenEl(ans[i] ?? EMPTY)));
      tokensBox.hidden = memorize;
      tokensBox.replaceChildren(
        ...tokens.map((t, k) => {
          const b = el("button", { type: "button", className: "fr-pick" }, tokenEl(t));
          b.classList.toggle("cursor", root.classList.contains("keyboard") && k === cursor);
          b.disabled = blocked || ans.length >= sol.length;
          b.addEventListener("click", () => pick(t));
          return b;
        }),
      );
      ready.hidden = !memorize;
      hint.hidden = !level.hidden || memorize;
      cancel.disabled = blocked || !ans.length;
      ok.hidden = ans.length < sol.length;
      ok.disabled = blocked;
    }

    function pick(t: string) {
      if (blocked || memorize || ans.length >= sol.length) return;
      ans.push(t);
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function check() {
      if (blocked || ans.length < sol.length) return;
      if (ans.every((t, i) => t === sol[i])) {
        blocked = true;
        memorize = false;
        sub++;
        score.set(sub, subs.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        render(true);
        solution.hidden = false;
        score.win(() => {
          if (sub >= subs.length) ctx.bonus.good(() => ctx.nextLevel(), "smiley");
          else start();
        });
      } else {
        blocked = true;
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(answer, () => {
          blocked = false;
          render();
        });
      }
    }

    const toggle = () => {
      if (blocked || !level.hidden) return;
      memorize = !memorize;
      render();
    };
    ready.addEventListener("click", toggle);
    hint.addEventListener("click", toggle);
    cancel.addEventListener("click", () => {
      if (blocked || !ans.length) return;
      ans.pop();
      render();
    });
    ok.addEventListener("click", check);

    return {
      ready: loaded.then(() => undefined),
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (e.key === "Tab") {
          toggle();
          return true;
        }
        if (e.key === "Enter") {
          if (memorize) toggle();
          else check();
          return true;
        }
        if (e.key === "Backspace" || e.key === "Delete") {
          cancel.click();
          return true;
        }
        if (memorize) return false;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          root.classList.add("keyboard");
          cursor = (cursor + (e.key === "ArrowRight" ? 1 : -1) + tokens.length) % tokens.length;
          render();
          return true;
        }
        if (e.key === " ") {
          pick(tokens[cursor]);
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
