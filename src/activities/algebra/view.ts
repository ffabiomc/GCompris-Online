// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/algebra_by/Algebra.qml.

import "./algebra.css";
import { createBalloon } from "../../core/balloon";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createNumPad } from "../../core/numpad";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { AlgebraRound, buildQuestions, Operator, type AlgebraDataset } from "./engine";

export const algebraEngine: Engine = {
  settings: () => [{ type: "range", key: "speed", label: "speed", min: 1, max: 10, default: 5 }],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const op = (ctx.info.options.operator as Operator) ?? Operator.PLUS;
    // Like activity.datasets upstream: every level file contributes its data entries.
    const datasets = levelFiles.flatMap((f) => f.data as AlgebraDataset[]);
    const root = ctx.root;
    root.classList.add("algebra");
    root.style.backgroundImage = `url("${ctx.asset("activities/algebra/background.svg")}")`;

    let round: AlgebraRound;
    let blocked = true;
    let cancelError = () => {};

    const operation = el("div", { className: "algebra-operation" });
    operation.setAttribute("aria-live", "polite");
    const first = el("span");
    const second = el("span");
    const answer = el("span", { className: "algebra-answer" });
    operation.append(first, el("span", { textContent: op }), second, el("span", { textContent: "=" }), answer);

    const score = createScore();
    const ok = el("button", { type: "button", className: "algebra-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const controls = el("div", { className: "algebra-controls" }, score.element, ok);

    const ready = el("button", { type: "button", className: "ready-button", textContent: ctx.t("ready") });
    const numpad = createNumPad((value) => {
      answer.textContent = value || " ";
      ok.disabled = blocked || value === "";
    });
    const balloon = createBalloon(ctx.asset("core/resource/tuxballoon.svg"), () => {
      blocked = true;
      ctx.bonus.bad(run);
    });
    const objective = el("p", { className: "algebra-objective" });

    root.append(balloon.element, objective, operation, controls, ready, numpad.element);

    const setPlaying = (playing: boolean) => {
      root.classList.toggle("playing", playing);
      ready.hidden = playing;
    };

    function setLevel(index: number) {
      cancelError();
      round = new AlgebraRound(op, buildQuestions(datasets[index], op));
      objective.textContent = ctx.tr(levelFiles[index]?.objective);
      score.set(0, round.total);
      blocked = true;
      balloon.stopMoving();
      setPlaying(false);
      ready.focus();
    }

    function run() {
      const [a, b] = round.current;
      first.textContent = String(a);
      second.textContent = String(b);
      numpad.maxDigits = String(round.result).length + 1;
      blocked = false;
      numpad.enabled = true;
      numpad.reset();
      setPlaying(true);
      balloon.startMoving(100000 / ctx.settings.speed);
    }

    function check() {
      if (blocked || numpad.answer === "") return;
      blocked = true;
      numpad.enabled = false;
      ok.disabled = true;
      balloon.startMoving(100000);
      if (round.submit(parseInt(numpad.answer, 10))) {
        score.set(round.solved, round.total);
        ctx.sounds.play("good");
        const current = round;
        score.win(() => {
          if (current !== round) return; // level changed meanwhile
          if (round.done) ctx.bonus.good(() => ctx.nextLevel());
          else run();
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(operation, run);
      }
    }

    ready.addEventListener("click", run);
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return datasets.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter") {
          if (!ready.hidden) run();
          else check();
          return true;
        }
        return !blocked && numpad.key(e);
      },
      destroy() {
        cancelError();
        balloon.destroy();
      },
    };
  },
};
