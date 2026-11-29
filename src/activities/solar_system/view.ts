// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/solar_system/SolarSystem.qml,
// QuizScreen.qml and PlanetInSolarModel.qml. Learning mode: choose a body,
// answer its questions with the closeness meter (level 2 hides the
// picture). Assessment mode: 20 to 24 questions and a score in percent.

import "./solar_system.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import { richText, showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Assessment, options, type Body, type Option, type Question } from "./engine";

type Tr = Record<string, string>;
const MODES = { learning: 1, assessment: 2 } as const;

export const solarSystemEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "ssSelectMode",
      default: MODES.learning,
      choices: [
        { value: MODES.learning, label: "ssModeLearning" },
        { value: MODES.assessment, label: "ssModeAssessment" },
      ],
    },
  ],
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const bodies = (levelFiles[0].data as Body<Tr>[][])[0];
    const root = ctx.root;
    root.classList.add("solar-system");
    root.style.backgroundImage = `url("${ctx.asset("activities/solar_system/resource/background.svg")}")`;
    const assessment = () => (ctx.settings.mode ?? MODES.learning) === MODES.assessment;

    // PlanetInSolarModel: the bodies in a row (a column on narrow screens).
    const planetRow = (hint: boolean) =>
      el(
        "div",
        { className: "ss-planets" },
        ...bodies.map((b, i) => {
          const item = el(
            hint ? "div" : "button",
            { className: "ss-planet" },
            el("span", { textContent: ctx.tr(b.bodyName) }),
            el("img", { src: ctx.asset(b.realImg), alt: "" }),
          );
          item.style.setProperty("--size", String(b.bodySize));
          if (!hint) item.addEventListener("click", () => openPlanet(i));
          return item;
        }),
      );
    const menu = planetRow(false);

    // QuizScreen
    const question = el("p", { className: "ss-question" });
    const picture = el("img", { className: "ss-picture", alt: "" });
    const answers = el("div", { className: "ss-answers" });
    const meter = el("p", { className: "ss-meter" });
    const progress = el("div", { className: "ss-progress" }, el("div", { className: "ss-progress-fill" }), el("span"));
    const score = createScore();
    const hintButton = el("button", { type: "button", className: "ss-tool" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hintButton.setAttribute("aria-label", ctx.t("ssHintTitle"));
    const back = el("button", { type: "button", className: "ss-back", textContent: ctx.t("ssView") });
    const restart = el("div", { className: "ss-restart" });
    const reload = el("button", { type: "button", className: "ss-tool" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    const quiz = el(
      "div",
      { className: "ss-quiz" },
      question,
      el("div", { className: "ss-quiz-body" }, picture, answers),
      el("div", { className: "ss-quiz-bottom" }, back, hintButton, score.element, meter, progress),
      restart,
    );

    // Hint dialog (learning) and the solar system picture (assessment hint).
    const solarHint = el("div", { className: "ss-solar-hint" }, planetRow(true));
    const closeSolar = el("button", { type: "button", className: "dialog-close" });
    closeSolar.setAttribute("aria-label", ctx.t("close"));
    solarHint.style.backgroundImage = root.style.backgroundImage;
    solarHint.append(closeSolar);
    const hintText = el("div", { className: "ss-hint-text" });
    const viewSolar = el("button", { type: "button", className: "ss-back", textContent: ctx.t("ssView") });
    const closeHint = el("button", { type: "button", className: "dialog-close" });
    closeHint.setAttribute("aria-label", ctx.t("close"));
    const hintDialog = el("div", { className: "ss-hint-dialog" }, closeHint, el("h2", { textContent: ctx.t("ssHintTitle") }), hintText, viewSolar);
    root.append(menu, quiz, hintDialog, solarHint);
    solarHint.hidden = hintDialog.hidden = true;
    closeSolar.addEventListener("click", () => (solarHint.hidden = true));
    closeHint.addEventListener("click", () => (hintDialog.hidden = true));
    viewSolar.addEventListener("click", () => (solarHint.hidden = false));

    let levelIndex = 0;
    let body = -1;
    let list: Question<Tr>[] = [];
    let sub = 0;
    let current: Question<Tr> | null = null;
    let opts: Option<Tr>[] = [];
    let focus = -1;
    let blocked = false;
    let test: Assessment<Tr> | null = null;
    let timer = 0;
    let cancelError = () => {};

    let intro: ReturnType<typeof showTutorial> | null = null;
    function showIntro() {
      const mode = ctx.t(assessment() ? "ssAssessment" : "ssLearning");
      const texts = [ctx.t("ssIntroCommon").replace("%1", mode), ...(assessment() ? ["ssAssess1", "ssAssess2", "ssAssess3"] : ["ssLearn1", "ssLearn2"]).map((k) => ctx.t(k))];
      intro?.close();
      intro = showTutorial(ctx, texts.map((text) => ({ text, rich: true })), () => (intro = null), true);
    }

    function showMenu() {
      clearTimeout(timer);
      cancelError();
      body = -1;
      quiz.hidden = true;
      menu.hidden = false;
    }

    function openPlanet(i: number) {
      body = i;
      menu.hidden = true;
      quiz.hidden = false;
      startLevel();
    }

    function startLevel() {
      clearTimeout(timer);
      cancelError();
      restart.hidden = true;
      question.hidden = score.element.hidden = false;
      if (assessment()) {
        test = new Assessment(bodies);
        nextQuestion();
        return;
      }
      test = null;
      list = [...bodies[body].levels].sort(() => Math.random() - 0.5);
      sub = 0;
      nextQuestion();
    }

    function nextQuestion() {
      blocked = false;
      focus = -1;
      if (test) {
        current = test.next();
        if (!current) {
          finish();
          return;
        }
        score.set(test.asked, test.total);
      } else {
        score.set(sub, list.length);
        if (sub >= list.length) {
          ctx.bonus.good(() => ctx.nextLevel(), "flower");
          return;
        }
        current = list[sub];
        meter.textContent = ctx.t("ssAccuracy").replace("%1", "0");
      }
      const learning = !test;
      quiz.classList.toggle("assessment", !learning);
      picture.hidden = !learning || levelIndex === 1;
      if (learning) picture.src = ctx.asset(bodies[body].realImg);
      meter.hidden = !learning;
      progress.hidden = learning;
      back.hidden = !learning;
      hintButton.hidden = learning ? body === 0 || !current.hintProvided : false;
      updateProgress();
      question.textContent = ctx.tr(current.question);
      opts = options(current);
      answers.replaceChildren(
        ...opts.map((o, k) => {
          const b = el("button", { type: "button", className: "ss-answer", textContent: ctx.tr(o.value) });
          b.addEventListener("click", () => choose(k));
          return b;
        }),
      );
    }

    function updateProgress() {
      if (!test) return;
      (progress.firstElementChild as HTMLElement).style.width = `${test.percentage}%`;
      (progress.lastElementChild as HTMLElement).textContent = `${test.percentage}%`;
    }

    function choose(k: number) {
      if (blocked || !current) return;
      blocked = true;
      const o = opts[k];
      const button = answers.children[k] as HTMLElement;
      const right = o.closeness === 100;
      ctx.sounds.playFile(`core/resource/sounds/${right ? "completetask" : "crash"}.wav`);
      button.classList.add(right ? "right" : "wrong");
      if (test) {
        test.answer(right);
        updateProgress();
        timer = window.setTimeout(nextQuestion, right ? 600 : 900);
        return;
      }
      meter.textContent = ctx.t("ssAccuracy").replace("%1", String(o.closeness));
      meter.animate([{ scale: 1 }, { scale: 1.1 }, { scale: 1 }], { duration: 900, iterations: right ? 2 : 1 });
      if (right) {
        sub++;
        score.set(sub, list.length);
        score.win(() => {});
        timer = window.setTimeout(nextQuestion, 1800);
      } else
        cancelError = flashError(button, () => {
          button.classList.remove("wrong");
          blocked = false;
        });
    }

    function finish() {
      const value = test!.percentage;
      restart.replaceChildren(richText(ctx.t("ssFinal").replace("%1", String(value)).replace("%2", ctx.t(value <= 90 ? "ssFail" : "ssPass"))), el("br"), reload);
      restart.hidden = false;
      answers.replaceChildren();
      question.hidden = hintButton.hidden = score.element.hidden = true;
    }
    reload.addEventListener("click", startLevel);

    hintButton.addEventListener("click", () => {
      if (test) {
        solarHint.hidden = false;
        return;
      }
      const b = bodies[body];
      hintText.replaceChildren(
        ...[
          ctx.t("ssHint1").replace("%1", ctx.tr(b.temperatureHint)),
          ctx.t("ssHint2").replace("%1", ctx.tr(b.lengthOfYearHint)),
          ctx.t("ssHint3"),
        ].map((s) => el("p", {}, richText(s))),
      );
      hintDialog.hidden = false;
    });
    back.addEventListener("click", showMenu);

    function applyMode() {
      if (assessment()) {
        menu.hidden = true;
        quiz.hidden = false;
        body = -1;
        startLevel();
      } else showMenu();
      showIntro();
    }

    return {
      get levelCount() {
        return assessment() ? 1 : 2;
      },
      setLevel(i) {
        levelIndex = i;
        if (!assessment() && body < 0) {
          if (!intro) showMenu();
          return;
        }
        startLevel();
      },
      onSettingsChanged: applyMode,
      onKey(e) {
        if (intro) return intro.key(e);
        if (!hintDialog.hidden || !solarHint.hidden) {
          if (e.key !== "Escape") return false;
          hintDialog.hidden = solarHint.hidden = true;
          return true;
        }
        const buttons = [...(menu.hidden ? answers.children : menu.children)] as HTMLElement[];
        if (!buttons.length) return false;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") focus = (focus + 1) % buttons.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") focus = (focus - 1 + buttons.length) % buttons.length;
        else if ((e.key === "Enter" || e.key === " ") && focus >= 0) {
          buttons[focus].click();
          return true;
        } else if (e.key === "Tab" && !hintButton.hidden && menu.hidden) {
          hintButton.click();
          return true;
        } else return false;
        buttons[focus].focus();
        return true;
      },
      ready: Promise.resolve().then(applyMode),
      destroy() {
        clearTimeout(timer);
        cancelError();
      },
    };
  },
};
