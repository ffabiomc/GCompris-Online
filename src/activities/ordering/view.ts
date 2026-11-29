// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/ordering_numbers/Ordering.qml,
// OrderingPlaceholder.qml and OrderingElement.qml.
// Items are dragged from the lower box to the upper box (and reordered there).
// A tap also moves an item to the other box, which is easier for small children.

import "./ordering.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { checkOrder, generate, prepareLevels, type OrderingLevel, type OrderingMode, type RawOrderingLevel } from "./engine";

const INSTRUCTION: Record<string, string> = {
  "numbers-ascending": "orderNumbersAsc",
  "numbers-descending": "orderNumbersDesc",
  "alphabets-ascending": "orderAlphaAsc",
  "alphabets-descending": "orderAlphaDesc",
  sentences: "orderSentences",
  chronology: "orderChronology",
};

export const orderingEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = ctx.info.options.mode as OrderingMode;
    const raw = levelFiles.flatMap((f) => f.data as RawOrderingLevel[]);
    let levels: OrderingLevel[] = prepareLevels(raw, mode, ctx.tr);

    const root = ctx.root;
    root.classList.add("ordering", `ordering-${mode}`);
    root.style.backgroundImage = `url("${ctx.asset("activities/learn_digits/hillside.svg")}")`;

    const instruction = el("p", { className: "ordering-instruction" });
    const target = el("div", { className: "ordering-box ordering-target" });
    const origin = el("div", { className: "ordering-box ordering-origin" });
    const ok = el("button", { type: "button", className: "ordering-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    root.append(instruction, el("div", { className: "ordering-boxes" }, target, el("div", { className: "ordering-origin-wrap" }, origin, ok)));

    let level = 0;
    let expected: string[] = [];
    let blocked = false;

    function item(value: string): HTMLButtonElement {
      const b = el("button", { type: "button", className: "ordering-item" });
      b.dataset.value = value;
      if (mode === "chronology") b.append(el("img", { src: ctx.asset(value), alt: "" }));
      else b.textContent = value;
      b.addEventListener("pointerdown", (e) => startDrag(e, b));
      b.addEventListener("click", (e) => {
        // Keyboard activation (detail 0) or a tap that did not turn into a drag.
        if (e.detail === 0 || !dragged) moveTo(b, b.parentElement === origin ? target : origin);
      });
      return b;
    }

    function setLevel(index: number) {
      level = index;
      const lv = levels[level];
      const g = generate(lv, mode);
      expected = g.expected;
      target.replaceChildren();
      origin.replaceChildren(...g.shuffled.map(item));
      const key = lv.instruction ? "" : mode === "sentences" || mode === "chronology" ? INSTRUCTION[mode] : INSTRUCTION[`${mode}-${lv.mode}`];
      instruction.textContent = lv.instruction ?? ctx.t(key);
      blocked = false;
      update();
    }

    function update() {
      ok.hidden = origin.childElementCount > 0;
    }

    function resetColors() {
      target.querySelectorAll(".ordering-item").forEach((n) => n.classList.remove("right", "wrong"));
    }

    function moveTo(node: HTMLElement, box: HTMLElement, before: Element | null = null) {
      if (blocked) return;
      resetColors();
      box.insertBefore(node, before);
      update();
    }

    // ------------------------------------------------------------ dragging
    let dragged = false;

    function startDrag(e: PointerEvent, node: HTMLButtonElement) {
      if (blocked || e.button > 0) return;
      dragged = false;
      const startX = e.clientX;
      const startY = e.clientY;
      let ghost: HTMLElement | null = null;
      let marker: HTMLElement | null = null;
      const rect = node.getBoundingClientRect();
      const host = root.getBoundingClientRect();

      const move = (ev: PointerEvent) => {
        if (!ghost) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 8) return;
          dragged = true;
          // Capture only once it is a drag: capturing earlier would retarget the tap's click.
          root.setPointerCapture?.(e.pointerId);
          resetColors();
          ghost = node.cloneNode(true) as HTMLElement;
          ghost.classList.add("ordering-ghost");
          Object.assign(ghost.style, { width: `${rect.width}px`, height: `${rect.height}px` });
          root.append(ghost);
          node.classList.add("dragging");
          marker = el("span", { className: "ordering-marker" });
        }
        ghost.style.left = `${ev.clientX - host.left - rect.width / 2}px`;
        ghost.style.top = `${ev.clientY - host.top - rect.height / 2}px`;
        const drop = dropPlace(ev.clientX, ev.clientY);
        if (drop) drop.box.insertBefore(marker!, drop.before);
        else marker!.remove();
      };
      const up = (ev: PointerEvent) => {
        root.removeEventListener("pointermove", move);
        root.removeEventListener("pointerup", up);
        root.removeEventListener("pointercancel", up);
        if (!ghost) return;
        const drop = dropPlace(ev.clientX, ev.clientY);
        marker?.remove();
        ghost.remove();
        node.classList.remove("dragging");
        if (drop) moveTo(node, drop.box, drop.before === node ? node.nextElementSibling : drop.before);
        // Let the click that follows pointerup know it was a drag.
        setTimeout(() => (dragged = false), 0);
      };
      root.addEventListener("pointermove", move);
      root.addEventListener("pointerup", up);
      root.addEventListener("pointercancel", up);
    }

    /** Which box is under the pointer, and before which item to insert. */
    function dropPlace(x: number, y: number): { box: HTMLElement; before: Element | null } | null {
      for (const box of [target, origin]) {
        const r = box.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
        const items = [...box.querySelectorAll(".ordering-item:not(.dragging)")];
        const rtl = getComputedStyle(box).direction === "rtl";
        const before = items.find((n) => {
          const b = n.getBoundingClientRect();
          const sameRow = y < b.bottom && y > b.top - 4;
          const afterInRow = rtl ? x > b.left + b.width / 2 : x < b.left + b.width / 2;
          return (sameRow && afterInRow) || y < b.top;
        });
        return { box, before: before ?? null };
      }
      return null;
    }

    // ------------------------------------------------------------- checking
    function check() {
      if (blocked || origin.childElementCount) return;
      const nodes = [...target.querySelectorAll<HTMLElement>(".ordering-item")];
      const result = checkOrder(
        nodes.map((n) => n.dataset.value!),
        expected,
      );
      nodes.forEach((n, i) => n.classList.add(result[i] ? "right" : "wrong"));
      blocked = true;
      if (result.every(Boolean)) ctx.bonus.good(() => ctx.nextLevel(), "lion");
      else ctx.bonus.bad(() => (blocked = false), "lion");
    }
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter" && !ok.hidden) {
          check();
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
