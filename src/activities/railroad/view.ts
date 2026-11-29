// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/railroad/Railroad.qml: a train shows at
// the top, then leaves; build it again from the locomotives and wagons
// below. Drag an item onto the track to add it where it is dropped, drag a
// wagon of the track to move it, or down to take it off. A tap on an item
// below adds it at the end of the train (upstream does it with Space).
// The hint button shows the model again; pressed once more, it gives back
// the train being built.

import "./railroad.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { DATASET, dropIndex, isRight, LEVELS, maxItems, moveItem, newTrain, sampleItems, SUBLEVELS } from "./engine";

type Phase = "intro" | "show" | "leaving" | "build" | "hint";

export const railroadEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/railroad/resource/${f}`);
    const root = ctx.root;
    root.classList.add("railroad");
    root.style.backgroundImage = `url("${res("railroad-bg.svg")}")`;

    const train = el("div", { className: "rr-train" });
    const top = el("div", { className: "rr-top" }, train);
    const samples = el("div", { className: "rr-samples" });
    const rails = el("div", { className: "rr-rails" });
    const ok = el("button", { type: "button", className: "rr-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", "OK");
    const hint = el("button", { type: "button", className: "rr-hint" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", "?");
    const score = createScore();
    const controls = el("div", { className: "rr-controls" }, hint, ok, score.element);
    root.append(rails, top, samples, controls);

    let level = 0;
    let sub = 0;
    let solution: string[] = [];
    let answer: string[] = [];
    let backup: string[] = [];
    let phase: Phase = "intro";
    let locked = false;
    let showTimer = 0;
    let leave: Animation | null = null;
    let cancelError: (() => void) | null = null;
    let W = 0;
    let H = 0;
    let cell = 0;
    let sampleW = 0;
    let rowH = 0;
    let tutorial: ReturnType<typeof showTutorial> | null = showTutorial(
      ctx,
      [{ text: ctx.t("rrIntro1") }, { text: ctx.t("rrIntro2") }],
      () => {
        tutorial = null;
        if (phase === "intro") startShow();
      },
      true,
    );

    const horizontal = () => W >= H;
    const columns = () => (horizontal() ? DATASET.columnsHorizontal : DATASET.columnsVertical)[level];

    function layout() {
      W = root.clientWidth;
      H = root.clientHeight;
      if (!W || !H) return;
      const shown = phase === "build" ? answer : solution;
      cell = W / (horizontal() ? (shown.length > 5 ? 7.2 : 5.66) : shown.length > 5 ? 7.1 : 5);
      sampleW = horizontal() ? W / 5.66 : W / 4.2;
      rowH = horizontal() ? H / 7 : H / 7.5;
      root.style.setProperty("--cell", `${cell}px`);
      root.style.setProperty("--sample", `${sampleW}px`);
      root.style.setProperty("--row", `${rowH}px`);
      root.style.setProperty("--cols", String(columns()));
      const rows = Math.ceil(sampleItems(level).length / columns());
      const lineGap = rowH - sampleW * (100 / 240);
      rails.replaceChildren(
        ...Array.from({ length: rows }, (_, i) => {
          const r = el("span");
          r.style.top = `${H * 0.2 + rowH * (i + 1) - lineGap}px`;
          return r;
        }),
      );
    }

    function renderTrain() {
      const shown = phase === "build" ? answer : solution;
      train.replaceChildren(
        ...shown.map((id, i) => {
          const img = el("img", { className: "rr-item", src: res(`${id}.svg`), alt: "" });
          img.dataset.id = id;
          img.dataset.index = String(i);
          img.addEventListener("pointerdown", (e) => trainDown(e, i));
          return img;
        }),
      );
      root.dataset.answer = answer.join(",");
      root.dataset.solution = phase === "build" ? "" : solution.join(",");
      layout();
    }

    function renderSamples() {
      samples.replaceChildren(
        ...sampleItems(level).map((id) => {
          const img = el("img", { className: "rr-item", src: res(`${id}.svg`), alt: "" });
          img.dataset.id = id;
          img.addEventListener("pointerdown", (e) => sampleDown(e, id));
          return el("div", { className: "rr-cell" }, img);
        }),
      );
    }

    function setPhase(p: Phase) {
      phase = p;
      root.dataset.phase = p;
      samples.hidden = p !== "build";
      ok.hidden = !(p === "build" || p === "show");
      renderTrain();
    }

    function stopShow() {
      clearTimeout(showTimer);
      leave?.cancel();
      leave = null;
      train.style.transform = "";
    }

    function newSub() {
      stopShow();
      cancelError?.();
      locked = false;
      solution = newTrain(level);
      answer = [];
      backup = [];
      setPhase(tutorial ? "intro" : "show");
      if (!tutorial) startShow();
    }

    function startShow() {
      setPhase("show");
      showTimer = window.setTimeout(() => {
        setPhase("leaving");
        ctx.sounds.playFile("activities/railroad/resource/sounds/train.wav");
        leave = train.animate([{ transform: "translateX(0)" }, { transform: `translateX(${W}px)` }], {
          duration: 4000,
          easing: "cubic-bezier(0.95, 0.05, 0.795, 0.035)", // InExpo
          fill: "forwards",
        });
        leave.onfinish = () => {
          leave?.cancel();
          leave = null;
          toBuild();
        };
      }, DATASET.memoryTime[level] * 1000);
    }

    function toBuild() {
      stopShow();
      answer = [...backup];
      setPhase("build");
    }

    /** bar.hintClicked: skip the show, or toggle the model while building. */
    function onHint() {
      if (tutorial || locked) return;
      if (phase === "build") {
        backup = [...answer];
        stopShow();
        setPhase("hint");
      } else if (phase === "show" || phase === "leaving" || phase === "hint") toBuild();
    }

    function check() {
      if (locked) return;
      if (phase !== "build") {
        onHint();
        return;
      }
      if (!answer.length) return;
      locked = true;
      if (isRight(answer, solution)) {
        sub++;
        score.set(sub, SUBLEVELS);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= SUBLEVELS) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else newSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(top, () => {
          cancelError = null;
          locked = false;
        });
      }
    }

    ok.addEventListener("click", check);
    hint.addEventListener("click", onHint);

    // ------------------------------------------------------------ dragging
    let drag: { id: number; ghost: HTMLElement; dx: number; dy: number; sx: number; sy: number; from: number; item: string; source: HTMLElement } | null = null;

    function startDrag(e: PointerEvent, item: string, from: number, source: HTMLElement) {
      e.preventDefault();
      const r = source.getBoundingClientRect();
      const ghost = el("img", { className: "rr-ghost", src: res(`${item}.svg`), alt: "" });
      ghost.style.width = `${Math.max(cell, r.width)}px`;
      document.body.append(ghost);
      drag = { id: e.pointerId, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, from, item, source };
      moveGhost(e);
    }
    function moveGhost(e: PointerEvent) {
      if (!drag) return;
      drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px)`;
    }

    function sampleDown(e: PointerEvent, id: string) {
      if (phase !== "build" || locked || drag) return;
      startDrag(e, id, -1, e.currentTarget as HTMLElement);
    }
    function trainDown(e: PointerEvent, i: number) {
      if (locked || drag) return;
      if (phase !== "build") {
        onHint();
        return;
      }
      const src = e.currentTarget as HTMLElement;
      startDrag(e, answer[i], i, src);
      src.style.opacity = "0";
    }

    const onMove = (e: PointerEvent) => {
      if (drag && e.pointerId === drag.id) moveGhost(e);
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      d.ghost.remove();
      d.source.style.opacity = "";
      const tap = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8;
      const zone = train.getBoundingClientRect();
      const topR = top.getBoundingClientRect();
      const left = e.clientX - d.dx - zone.left;
      // upstream: the item's top within H / 12.5 of the track row's top
      const inTop = e.clientY - d.dy <= topR.bottom - cell * 0.42 + H / 12.5;
      if (d.from < 0) {
        if (answer.length >= maxItems(level)) return;
        if (tap) answer = [...answer, d.item];
        else if (inTop) answer.splice(dropIndex(left, cell, answer.length, W * 0.0025), 0, d.item);
        else return;
        ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      } else if (tap) return;
      else if (inTop) {
        // the item leaves its slot first, as upstream moves it to the end
        const rest = answer.filter((_, i) => i !== d.from);
        const to = Math.min(dropIndex(left, cell, rest.length + 1, W * 0.0025), rest.length);
        answer = moveItem([...rest, d.item], rest.length, to);
      } else {
        answer = answer.filter((_, i) => i !== d.from);
        ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      }
      renderTrain();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    const ro = new ResizeObserver(layout);
    ro.observe(root);

    return {
      levelCount: LEVELS,
      setLevel(n: number) {
        level = n;
        sub = 0;
        score.set(0, SUBLEVELS);
        renderSamples();
        newSub();
      },
      onKey(e: KeyboardEvent) {
        if (tutorial) return tutorial.key(e);
        if (e.key === "Enter") {
          check();
          return true;
        }
        if (e.key === "Tab") {
          onHint();
          return true;
        }
        if ((e.key === "Backspace" || e.key === "Delete") && phase === "build" && !locked && answer.length) {
          answer = answer.slice(0, -1);
          renderTrain();
          return true;
        }
        return false;
      },
      destroy() {
        stopShow();
        cancelError?.();
        tutorial?.close();
        drag?.ghost.remove();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      },
    };
  },
};
