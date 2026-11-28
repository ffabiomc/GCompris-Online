// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/family/Family.qml and Node.qml (family and
// family_find_relative).

import "./family.css";
import { el, shuffle } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { isPair, meIndex, questionIndex, type FamilyMode, type FamilyTree } from "./engine";

export const familyEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = (ctx.info.options.mode as FamilyMode) ?? "family";
    const trees = levelFiles.map((f) => (f.data as FamilyTree[])[0]);
    // Upstream plays the trees in a random order.
    const order = shuffle([...trees.keys()]);
    const res = (f: string) => ctx.asset(`activities/family/resource/${f}`);
    const root = ctx.root;
    root.classList.add("family", mode);
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const instruction = el("p", { className: "fa-instruction" });
    instruction.hidden = mode !== "find_relative";
    const tree = el("div", { className: "fa-tree" });
    const options = el("div", { className: "fa-options" });
    options.hidden = mode !== "family";
    root.append(instruction, el("div", { className: "fa-main" }, el("div", { className: "fa-area" }, tree), options));

    let t: FamilyTree;
    let first = -1;
    let blocked = false;
    let nodes: HTMLElement[] = [];

    function setLevel(index: number) {
      t = trees[order[index]];
      first = -1;
      blocked = false;
      instruction.textContent = ctx.t("faSelectPair").replace("%1", ctx.tr(t.answer[0]));
      const pos = (x: number, y: number) => ({ left: `${(x / 8) * 100}%`, top: `${(y / 5) * 100}%` });
      const parts: HTMLElement[] = [];
      t.edgeList.forEach(([x1, y1, x2, y2], i) => {
        const e = el("span", { className: "fa-edge" });
        Object.assign(e.style, pos(x1 - 0.5, y1 - 0.5), { width: x1 === x2 ? "" : `${((x2 - x1) / 8) * 100}%`, height: y1 === y2 ? "" : `${((y2 - y1) / 5) * 100}%` });
        e.classList.add(x1 === x2 ? "v" : "h");
        parts.push(e);
        if (t.edgeState[i] === 1) {
          const ring = el("img", { className: "fa-ring", src: res("rings.svg"), alt: "" });
          Object.assign(ring.style, pos(x1 + 0.3, y1 - 1 + 0.3));
          parts.push(ring);
        }
      });
      nodes = t.nodePositions.map(([x, y], i) => {
        const n = el("button", { type: "button", className: "fa-node" }, el("img", { src: res(t.nodeValue[i]), alt: "" }));
        Object.assign(n.style, pos(x - 1, y - 1));
        if (mode === "family") {
          n.disabled = true;
          if (t.currentState[i] !== "deactivate") n.classList.add(t.currentState[i]);
        } else n.addEventListener("click", () => select(i));
        n.setAttribute("aria-label", String(i + 1));
        parts.push(n);
        return n;
      });
      if (mode === "family") {
        const label = (i: number, side: number, cls: string, text: string) => {
          const [x, y] = t.nodePositions[i];
          const l = el("span", { className: `fa-label ${cls} ${side === 0 ? "left" : "right"}`, textContent: text });
          Object.assign(l.style, pos(side === 0 ? x - 1 : x, y - 1));
          parts.push(l);
        };
        label(meIndex(t), t.captions[0], "me", ctx.t("faMe"));
        label(questionIndex(t), t.captions[1], "question", "?");
        options.replaceChildren(
          ...shuffle([...t.options]).map((o) => {
            const b = el("button", { type: "button", className: "fa-option", textContent: ctx.tr(o) });
            b.addEventListener("click", () => answer(o.en === t.answer[0].en));
            return b;
          }),
        );
      }
      tree.replaceChildren(...parts);
    }

    function answer(good: boolean) {
      if (blocked) return;
      blocked = true;
      if (good) ctx.bonus.good(() => ctx.nextLevel(), "lion");
      else ctx.bonus.bad(() => (blocked = false), "lion");
    }

    function select(i: number) {
      if (blocked) return;
      if (first === -1) {
        first = i;
        nodes[i].classList.add("activeTo");
        return;
      }
      if (first === i) {
        nodes[i].classList.remove("activeTo");
        first = -1;
        return;
      }
      nodes[i].classList.add("activeTo");
      const good = isPair(t, first, i);
      const a = first;
      first = -1;
      blocked = true;
      if (good) ctx.bonus.good(() => ctx.nextLevel(), "lion");
      else
        ctx.bonus.bad(() => {
          nodes[a].classList.remove("activeTo");
          nodes[i].classList.remove("activeTo");
          blocked = false;
        }, "lion");
    }

    return {
      get levelCount() {
        return trees.length;
      },
      setLevel,
      onKey(e) {
        if (mode === "family" && /^[1-9]$/.test(e.key)) {
          (options.children[Number(e.key) - 1] as HTMLButtonElement | undefined)?.click();
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
