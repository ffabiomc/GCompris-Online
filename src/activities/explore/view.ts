// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/explore_farm_animals/ExploreLevels.qml,
// AnimalLevels.qml and AnimalDescriptionLevels.qml.

import "./explore.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { Exploration, levelOf, Quiz, stagesOf, type ExploreBoard, type ExploreItem } from "./engine";

export const exploreEngine: Engine = {
  create(ctx: ActivityContext) {
    const files = (ctx.info.boards ?? []).map((b) => b[0]);
    const audioQuestions = Boolean(ctx.info.options.audioQuestions);
    const stages = stagesOf(audioQuestions);
    const cache = new Map<string, ExploreBoard>();

    const root = ctx.root;
    root.classList.add("explore");
    const map = el("div", { className: "ex-map" });
    const instruction = el("p", { className: "ex-instruction" });
    const question = el("p", { className: "ex-question" });
    question.setAttribute("aria-live", "polite");
    const repeat = el("button", { type: "button", className: "ex-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    repeat.setAttribute("aria-label", "🔊");
    const score = createScore();
    score.element.classList.add("ex-score");
    const ok = el("button", { type: "button", className: "ex-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const panel = el("div", { className: "ex-panel" });
    panel.setAttribute("role", "dialog");
    root.append(el("div", { className: "ex-top" }, instruction, question), el("div", { className: "ex-area" }, map), repeat, score.element, ok, panel);

    let board: ExploreBoard;
    let stage = stages[0];
    let nodes: HTMLButtonElement[] = [];
    let exploration: Exploration;
    let quiz: Quiz;
    let blocked = false;
    let token = 0;
    let cancelError = () => {};

    function play(it: ExploreItem) {
      const a = it.audio;
      if (!a) return;
      if (typeof a === "string") ctx.sounds.playFile(a);
      else ctx.voices.play(a.voice, ctx.tr(it.title));
    }

    async function setLevel(index: number) {
      const my = ++token;
      cancelError();
      const { board: b, stage: s, stageIndex } = levelOf(index, audioQuestions);
      const file = files[b];
      if (!cache.has(file)) cache.set(file, await fetch(ctx.asset(file)).then((r) => r.json()));
      if (my !== token) return;
      board = cache.get(file)!;
      stage = s;
      blocked = false;
      ok.hidden = true;
      panel.classList.remove("open");
      instruction.textContent = ctx.tr(board.instructions[stageIndex]?.text);
      // Upstream: positions are relative to a centred square play area, and
      // the background image is three times that square, centred on it.
      // (absolute URL: inside a custom property a relative one would resolve
      // against the stylesheet.)
      map.style.setProperty("--bg", `url("${new URL(ctx.asset(board.backgroundImage), location.href).href}")`);

      exploration = new Exploration(board.tab.length);
      quiz = new Quiz(board.tab.length);
      nodes = board.tab.map((it, i) => {
        const b = el("button", { type: "button", className: "ex-item" }, el("img", { src: ctx.asset(it.image), alt: "" }));
        b.setAttribute("aria-label", stage === "explore" ? ctx.tr(it.title) : String(i + 1));
        Object.assign(b.style, {
          left: `${Number(it.x) * 100}%`,
          top: `${Number(it.y) * 100}%`,
          width: `${Number(it.width) * 100}%`,
          height: `${Number(it.height) * 100}%`,
        });
        b.addEventListener("click", () => select(i, b));
        return b;
      });
      map.replaceChildren(...nodes);
      score.set(0, board.tab.length);
      score.element.hidden = stage === "explore";
      ask();
    }

    function ask() {
      repeat.hidden = stage !== "sound";
      question.hidden = stage !== "description";
      if (stage === "explore" || quiz.done) return;
      const it = board.tab[quiz.current];
      if (stage === "description") question.textContent = ctx.tr(it.text2);
      else play(it);
    }

    function select(i: number, node: HTMLButtonElement) {
      if (blocked) return;
      if (stage === "explore") {
        exploration.visit(i);
        node.classList.add("visited");
        play(board.tab[i]);
        describe(board.tab[i]);
        return;
      }
      if (quiz.answer(i)) {
        ctx.sounds.play("good");
        score.set(quiz.index, board.tab.length);
        score.win(() => {});
        if (quiz.done) {
          blocked = true;
          ctx.bonus.good(() => ctx.nextLevel(), "smiley");
        } else ask();
      } else {
        ctx.sounds.play("bad");
        blocked = true;
        cancelError = flashError(node, () => (blocked = false));
      }
    }

    /** The description panel of the explore stage. */
    function describe(it: ExploreItem) {
      const close = el("button", { type: "button", className: "dialog-close" });
      close.setAttribute("aria-label", ctx.t("close"));
      panel.replaceChildren(
        el("header", {}, el("h2", { textContent: ctx.tr(it.title) }), close),
        el("div", { className: "ex-panel-body" }, it.image2 ? el("img", { src: ctx.asset(it.image2), alt: ctx.tr(it.title) }) : "", el("p", { textContent: ctx.tr(it.text) })),
      );
      panel.classList.add("open");
      close.addEventListener("click", closePanel);
      close.focus();
    }

    function closePanel() {
      panel.classList.remove("open");
      if (exploration.done && ok.hidden) {
        // All explored: a bonus, then the OK button leads to the questions.
        blocked = true;
        ctx.bonus.good(() => {
          ok.hidden = false;
          blocked = false;
        }, "flower");
      }
    }

    ok.addEventListener("click", () => ctx.nextLevel());
    repeat.addEventListener("click", () => !quiz.done && play(board.tab[quiz.current]));

    return {
      get levelCount() {
        return files.length * stages.length;
      },
      setLevel(index: number) {
        void setLevel(index);
      },
      onKey(e) {
        if (e.key === "Escape" && panel.classList.contains("open")) {
          closePanel();
          return true;
        }
        if (e.key === "Tab" && stage === "sound") {
          repeat.click();
          return true;
        }
        return false;
      },
      destroy() {
        token++;
        cancelError();
      },
    };
  },
};
