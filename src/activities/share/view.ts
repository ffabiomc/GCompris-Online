// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/share/Share.qml and its widgets: drag the
// girls and boys of the instruction into the centre, then the pieces of
// candy onto them so they all get the same share; what cannot be shared
// goes in the basket. A candy in a child's box can be dragged to another
// box, or tapped to take it back. After a candy has been dropped (or the
// candy tapped), tapping a box adds one more, as upstream.

import "./share.css";
import { el, shuffle } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { isRight, MAX_PER_CARD, setUp, type Card, type Setup, type ShareLevel, type ShareSubLevel } from "./engine";

type Kind = "girl" | "boy" | "basket" | "candy";

export const shareEngine: Engine = {
  settings: () => [{ type: "toggle", key: "counters", label: "shCounters", default: 1 }],
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as ShareLevel[]);
    const img = (k: string) => ctx.asset(`activities/share/resource/images/${k}.svg`);
    const root = ctx.root;
    root.classList.add("share");

    // ---------------------------------------------------------- side bar
    const ok = el("button", { type: "button", className: "sh-tool" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", "OK");
    const hint = el("button", { type: "button", className: "sh-tool" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", "?");
    const reload = el("button", { type: "button", className: "sh-tool" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    reload.setAttribute("aria-label", "↻");
    const widget = (kind: Kind) => {
      const count = el("span", { className: "sh-count" });
      const image = el("img", { src: img(kind), alt: "" });
      const w = el("div", { className: `sh-widget ${kind}` }, image, count);
      w.dataset.kind = kind;
      w.addEventListener("pointerdown", (e) => startDrag(e, kind, -1, w));
      return { w, count, image };
    };
    const girlW = widget("girl");
    const boyW = widget("boy");
    const basketW = widget("basket");
    const candyW = widget("candy");
    const side = el("div", { className: "sh-side" }, ok, girlW.w, boyW.w, basketW.w, candyW.w, hint, reload);

    const cards = el("div", { className: "sh-cards" });
    const instruction = el("div", { className: "sh-instruction" });
    const wrongMove = el("div", { className: "sh-wrong", textContent: ctx.t("shTooMany").replace("%1", String(MAX_PER_CARD)) });
    wrongMove.hidden = true;
    const grid = el("div", { className: "sh-grid" }, cards, instruction, wrongMove);
    const score = createScore();
    root.append(side, grid, score.element);

    let level = 0;
    let sub = 0;
    let order: ShareSubLevel[] = [];
    let setup: Setup;
    let saved: Setup | null = null;
    let placed: Card[] = [];
    let girls = 0;
    let boys = 0;
    let basket = false;
    let used = 0;
    let acceptCandy = false;
    let blocked = false;
    let cancelError: (() => void) | null = null;

    const counters = () => Number(ctx.settings.counters ?? 1) === 1;

    function renderSide() {
      girlW.w.hidden = setup.girls === 0;
      boyW.w.hidden = setup.boys === 0;
      basketW.w.hidden = !setup.showBasket;
      girlW.count.textContent = counters() ? String(setup.girls - girls) : "";
      boyW.count.textContent = counters() ? String(setup.boys - boys) : "";
      candyW.count.textContent = counters() ? String(setup.candies - used) : "";
      girlW.w.classList.toggle("spent", girls >= setup.girls);
      boyW.w.classList.toggle("spent", boys >= setup.boys);
      basketW.w.classList.toggle("spent", basket);
      candyW.w.classList.toggle("spent", used >= setup.candies);
      candyW.w.classList.toggle("wiggle", acceptCandy);
      grid.dataset.state = JSON.stringify({ placed, used, setup });
    }

    function renderCards() {
      cards.replaceChildren(
        ...placed.map((c, i) => {
          const area = el(
            "div",
            { className: "sh-area" },
            ...Array.from({ length: c.count }, () => {
              const candy = el("img", { className: "sh-candy", src: img("candy"), alt: "" });
              candy.addEventListener("pointerdown", (e) => {
                e.stopPropagation();
                startDrag(e, "candy", i, candy);
              });
              return candy;
            }),
          );
          area.addEventListener("click", () => {
            if (acceptCandy && !blocked) addCandy(i);
          });
          const card = el(
            "div",
            { className: "sh-card" },
            el("div", { className: "sh-card-top" }, el("img", { src: img(c.kind), alt: "" }), el("span", { textContent: String(c.count) })),
            area,
          );
          card.dataset.index = String(i);
          return card;
        }),
      );
      fitCards();
      renderSide();
    }

    function fitCards() {
      const W = cards.clientWidth;
      const H = cards.clientHeight;
      if (!W || !H) return;
      // Core.fitItems for 8 boxes
      let best = 0;
      for (let cols = 1; cols <= 8; cols++) {
        const rows = Math.ceil(8 / cols);
        best = Math.max(best, Math.min((W - 10 * (cols - 1)) / cols, (H - 10 * (rows - 1)) / rows));
      }
      cards.style.setProperty("--card", `${Math.floor(best)}px`);
    }

    function addCandy(i: number) {
      if (used >= setup.candies) {
        acceptCandy = false;
        renderSide();
        return;
      }
      if (placed[i].count + 1 > MAX_PER_CARD) {
        wrongMove.hidden = false;
        return;
      }
      placed[i].count++;
      used++;
      if (used >= setup.candies) acceptCandy = false;
      renderCards();
    }

    // ----------------------------------------------------------- dragging
    let drag: { id: number; ghost: HTMLElement; kind: Kind; from: number; sx: number; sy: number; source: HTMLElement } | null = null;

    function startDrag(e: PointerEvent, kind: Kind, from: number, source: HTMLElement) {
      if (blocked || drag || e.button > 0) return;
      if (from < 0) {
        if ((kind === "girl" && girls >= setup.girls) || (kind === "boy" && boys >= setup.boys) || (kind === "basket" && basket)) return;
        if (kind === "candy" && used >= setup.candies) return;
        if (kind !== "candy") acceptCandy = false;
      }
      e.preventDefault();
      instruction.hidden = true;
      const r = source.getBoundingClientRect();
      const ghost = el("img", { className: "sh-ghost", src: img(kind), alt: "" });
      const size = from < 0 ? Math.min(r.width, r.height) : r.width;
      ghost.style.width = ghost.style.height = `${size}px`;
      document.body.append(ghost);
      drag = { id: e.pointerId, ghost, kind, from, sx: e.clientX, sy: e.clientY, source };
      source.classList.add("dragging");
      move(e);
    }
    function move(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      const s = drag.ghost.offsetWidth;
      drag.ghost.style.transform = `translate(${e.clientX - s / 2}px, ${e.clientY - s / 2}px)`;
    }
    function drop(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      d.ghost.remove();
      d.source.classList.remove("dragging");
      const tap = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const card = target?.closest<HTMLElement>(".sh-card");
      const inGrid = !!target?.closest(".sh-grid");
      if (d.kind === "candy" && d.from >= 0) {
        // a candy of a box: tap to take it back, drag it to another box
        if (tap) {
          placed[d.from].count--;
          used--;
        } else if (card && Number(card.dataset.index) !== d.from) {
          const to = Number(card.dataset.index);
          if (placed[to].count >= MAX_PER_CARD) wrongMove.hidden = false;
          else {
            placed[to].count++;
            placed[d.from].count--;
          }
        }
        renderCards();
        return;
      }
      if (d.kind === "candy") {
        if (tap) acceptCandy = !acceptCandy;
        else {
          acceptCandy = true;
          if (card) addCandy(Number(card.dataset.index));
        }
        renderSide();
        return;
      }
      if (!inGrid || tap) {
        // a tap on a child or the basket puts it in too: no aiming needed
        if (!tap) return;
      }
      if (d.kind === "girl" && girls < setup.girls) {
        girls++;
        placed.push({ kind: "girl", count: setup.placedInGirls });
      } else if (d.kind === "boy" && boys < setup.boys) {
        boys++;
        placed.push({ kind: "boy", count: setup.placedInBoys });
      } else if (d.kind === "basket" && !basket) {
        basket = true;
        placed.push({ kind: "basket", count: 0 });
      }
      renderCards();
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);

    // ------------------------------------------------------------- flow
    function instructionText(s: ShareSubLevel) {
      const given = s.instruction ? (typeof s.instruction === "string" ? s.instruction : ctx.tr(s.instruction)) : "";
      if (given) return given;
      return ctx.tn("shBoys", setup.boys) + ctx.tn("shGirls", setup.girls) + ctx.tn("shCandies", setup.candies - setup.used);
    }

    function resetBoard() {
      cancelError?.();
      placed = [];
      girls = boys = 0;
      basket = false;
      used = setup.used;
      acceptCandy = false;
      blocked = false;
      wrongMove.hidden = true;
      instruction.hidden = false;
      renderCards();
    }

    function startSub() {
      const s = order[sub];
      setup = setUp(s);
      saved = s.randomisedInputData ? setup : null;
      instruction.textContent = instructionText(s);
      score.set(sub, order.length);
      resetBoard();
    }

    function startLevel() {
      sub = 0;
      const lv = levels[level];
      order = lv.shuffle ? shuffle([...lv.subLevels]) : [...lv.subLevels];
      startSub();
    }

    function check() {
      if (blocked) return;
      blocked = true;
      acceptCandy = false;
      if (isRight(setup, placed)) {
        sub++;
        score.set(sub, order.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= order.length) ctx.bonus.good(() => ctx.nextLevel(), "tux");
          else startSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(grid, () => {
          cancelError = null;
          blocked = false;
        });
      }
      renderSide();
    }

    ok.addEventListener("click", check);
    hint.addEventListener("click", () => {
      if (!blocked) instruction.hidden = !instruction.hidden;
    });
    reload.addEventListener("click", () => {
      if (blocked) return;
      // reloadRandom: the same numbers again
      if (saved) setup = saved;
      resetBoard();
    });
    grid.addEventListener("click", (e) => {
      if (blocked || (e.target as HTMLElement).closest(".sh-card")) return;
      if (!wrongMove.hidden) wrongMove.hidden = true;
      else instruction.hidden = !instruction.hidden || !instruction.textContent;
    });

    const ro = new ResizeObserver(fitCards);
    ro.observe(cards);

    return {
      levelCount: levels.length,
      setLevel(n: number) {
        level = n;
        startLevel();
      },
      onSettingsChanged() {
        renderSide();
      },
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        return false;
      },
      destroy() {
        cancelError?.();
        drag?.ghost.remove();
        ro.disconnect();
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", drop);
        window.removeEventListener("pointercancel", drop);
      },
    };
  },
};
