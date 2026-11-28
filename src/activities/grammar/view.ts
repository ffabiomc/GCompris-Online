// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/grammar_analysis/GrammarAnalysis.qml,
// GrammarToken.qml and WordAndClass.qml (grammar_analysis, grammar_classes):
// pick a grammatical class, then the box under each word of that class.

import "./grammar.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { analyze, check, exercisesOf, goalOf, pieces, usableLevels, type GrammarData, type Piece } from "./engine";

/** Writing systems without spaces between words (Core.localeNeedSpaces). */
const NO_SPACES = ["zh", "ja", "th", "lo", "km", "my"];

export const grammarEngine: Engine = {
  create(ctx: ActivityContext) {
    const mode = (ctx.info.options.mode as string) ?? "_analysis";
    const classesMode = mode === "_classes";
    const dir = `activities/grammar${mode}/resource`;
    const svg = (f: string) => ctx.asset(`activities/grammar_analysis/resource/svg/${f}`);
    const root = ctx.root;
    root.classList.add("grammar");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const objective = el("p", { className: "gr-objective" });
    const tokens = el("div", { className: "gr-tokens" });
    const sentence = el("div", { className: "gr-sentence" });
    const ok = el("button", { type: "button", className: "gr-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("gr-score");
    root.append(objective, tokens, el("div", { className: "gr-area" }, sentence), ok, score.element);

    let data: GrammarData;
    let levels: number[] = [];
    let level = 0;
    let exercises: { sentence: string; answer: string }[] = [];
    let index = 0;
    let ps: Piece[] = [];
    let proposals: string[][] = [];
    let goal: string[] = [];
    let selectedToken = 0;
    let selectedBox = 0;
    let boxes: { piece: number; box: number; el: HTMLButtonElement }[] = [];
    let keysOnTokens = true;
    let blocked = false;
    let rtl = false;
    let cancelError = () => {};

    /** grammar<mode>-<locale>.json, else the language, else English (as upstream). */
    async function load(): Promise<void> {
      const locale = getLocale().split("@")[0];
      for (const l of [locale, locale.split("_")[0], "en"]) {
        const r = await fetch(ctx.asset(`${dir}/grammar${mode}-${l}.json`)).catch(() => null);
        if (r?.ok) {
          try {
            data = await r.json();
            rtl = ["ar", "he", "fa", "ur"].includes(l.slice(0, 2));
            levels = usableLevels(data, classesMode);
            return;
          } catch {
            /* try the next one */
          }
        }
      }
    }
    const ready = load();

    function setLevel(i: number) {
      cancelError();
      level = levels[i];
      exercises = exercisesOf(data, level, classesMode);
      goal = goalOf(data, level, classesMode);
      index = 0;
      score.set(0, exercises.length);
      objective.textContent = data.levels[level].objective;
      const syntax = data.syntax.filter((s) => goal.includes(s.code));
      tokens.replaceChildren(
        ...[...syntax.map((s) => ({ code: s.code, name: s.wordClass, img: svg(s.image) })), { code: "_", name: ctx.t("grEmpty"), img: ctx.asset("core/resource/cancel.svg") }].map((t, k) => {
          const b = el("button", { type: "button", className: "gr-token" }, el("img", { src: t.img, alt: "" }), el("span", { textContent: t.name }));
          b.dataset.code = t.code;
          b.addEventListener("click", () => {
            selectedToken = k;
            keysOnTokens = true;
            paint();
          });
          return b;
        }),
      );
      selectedToken = 0;
      question();
    }

    function question() {
      blocked = false;
      const ex = exercises[index];
      ps = pieces(analyze(ex, data.syntax.map((s) => s.code)), goal, !NO_SPACES.includes(getLocale().slice(0, 2)));
      proposals = ps.map((p) => p.boxes.map(() => "_"));
      boxes = [];
      selectedBox = 0;
      sentence.dir = rtl ? "rtl" : "ltr";
      sentence.replaceChildren(
        ...ps.map((p, i) => {
          if (!p.boxes.length) return el("span", { className: "gr-gap", textContent: p.text });
          const row = el("div", { className: "gr-boxes" });
          p.boxes.forEach((_, j) => {
            const b = el("button", { type: "button", className: "gr-box" });
            b.setAttribute("aria-label", `${p.text} ${j + 1}`);
            b.addEventListener("click", () => {
              selectedBox = boxes.findIndex((x) => x.el === b);
              keysOnTokens = false;
              assign();
            });
            boxes.push({ piece: i, box: j, el: b });
            row.append(b);
          });
          return el("div", { className: "gr-word" }, el("span", { className: "gr-text", textContent: p.text }), row);
        }),
      );
      paint();
    }

    function assign() {
      if (blocked) return;
      const target = boxes[selectedBox];
      if (!target) return;
      const code = (tokens.children[selectedToken] as HTMLElement).dataset.code ?? "_";
      const cur = proposals[target.piece][target.box];
      // Tapping a box again with the same class empties it.
      proposals[target.piece][target.box] = cur === code ? "_" : code;
      paint();
    }

    function paint() {
      [...tokens.children].forEach((t, k) => t.classList.toggle("selected", k === selectedToken));
      boxes.forEach((b, k) => {
        const code = proposals[b.piece][b.box];
        const s = data.syntax.find((x) => x.code === code);
        b.el.replaceChildren(...(s ? [el("img", { src: svg(s.image), alt: s.wordClass })] : []));
        b.el.classList.toggle("cursor", !keysOnTokens && k === selectedBox);
      });
      root.classList.toggle("keys-on-boxes", !keysOnTokens);
    }

    function validate() {
      if (blocked) return;
      blocked = true;
      if (check(ps, proposals)) {
        index++;
        score.set(index, exercises.length);
        ctx.sounds.play("good");
        score.win(() => {
          if (index >= exercises.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else question();
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(sentence, () => (blocked = false));
      }
    }
    ok.addEventListener("click", validate);

    return {
      ready,
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (blocked) return false;
        const n = keysOnTokens ? tokens.children.length : boxes.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const d = (e.key === "ArrowLeft") !== rtl ? n - 1 : 1;
          if (keysOnTokens) selectedToken = (selectedToken + d) % n;
          else selectedBox = (selectedBox + d) % n;
          paint();
          return true;
        }
        if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "Tab") {
          keysOnTokens = !keysOnTokens;
          paint();
          return true;
        }
        if (e.key === " ") {
          assign();
          return true;
        }
        if (e.key === "Backspace") {
          selectedBox = (selectedBox + boxes.length - 1) % boxes.length;
          keysOnTokens = false;
          paint();
          return true;
        }
        if (e.key === "Enter") {
          validate();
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
