// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/categorization/CategoryReview.qml and
// Zone.qml with the embedded categories (letters, numbers, fishes, tools,
// monuments, renewable energy). Drag the pictures from the middle — or tap a
// picture then a side — to the right if they belong to the category, else to
// the left; OK checks. The lessons of every category follow each other as
// levels (upstream picks a category in a menu first).

import "./categorization.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import {
  countCorrect,
  lessonItems,
  type Category,
  type CategoryLesson,
  type CatItem,
} from "./engine";

type Zone = "left" | "right" | null;

export const categorizationEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: 1,
      choices: [
        { value: 1, label: "ctEasy" },
        { value: 2, label: "ctMedium" },
        { value: 3, label: "ctExpert" },
      ],
    },
  ],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const categories = levelFiles.map((f) => (f.data as Category[])[0]);
    const lessons = categories.flatMap((c) =>
      c.content.map((l) => ({ category: c, lesson: l })),
    );
    const root = ctx.root;
    root.classList.add("categorization");
    root.style.backgroundImage = `url("${ctx.asset("activities/categorization/resource/background.svg")}")`;

    const instruction = el("p", { className: "ct-instruction" });
    instruction.addEventListener("click", () =>
      instruction.classList.toggle("hidden"),
    );
    // The instruction covers the pictures: any touch elsewhere hides it.
    root.addEventListener(
      "pointerdown",
      (e) => {
        if (e.target !== instruction) instruction.classList.add("hidden");
      },
      true,
    );
    const header = el(
      "div",
      { className: "ct-header" },
      el("img", { className: "ct-icon", alt: "" }),
      el("span", { className: "ct-name" }),
    );
    const zones = {
      left: el("div", { className: "ct-zone left" }),
      middle: el("div", { className: "ct-zone middle" }),
      right: el("div", { className: "ct-zone right" }),
    };
    const ok = el(
      "button",
      { type: "button", className: "ct-ok" },
      el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }),
    );
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(
      el(
        "div",
        { className: "ct-zones" },
        zones.left,
        zones.middle,
        zones.right,
      ),
      el("div", { className: "ct-top" }, header, instruction),
      el("div", { className: "ct-end" }, ok, score.element),
    );

    let current: { category: Category; lesson: CategoryLesson };
    let items: CatItem[] = [];
    let placed: Zone[] = [];
    let picked = -1;
    let blocked = false;

    const mode = () => Number(ctx.settings.mode ?? 1);

    function setLevel(i: number) {
      current = mode() === 3 ? shuffle([...lessons])[0] : lessons[i];
      items = lessonItems(current.lesson);
      placed = items.map(() => null);
      picked = -1;
      blocked = false;
      const expert = mode() === 3;
      (header.firstElementChild as HTMLImageElement).src = ctx.asset(
        current.category.image,
      );
      (header.lastElementChild as HTMLElement).textContent = ctx.tr(
        current.category.name as never,
      );
      header.hidden = expert;
      instruction.textContent = expert
        ? ctx.t("ctGeneric")
        : ctx.tr(current.lesson.instructions as never);
      instruction.classList.remove("hidden");
      score.element.hidden = mode() !== 1;
      score.set(0, items.length);
      render();
    }

    function render() {
      for (const z of Object.values(zones)) z.replaceChildren();
      items.forEach((it, i) => {
        const img = el("img", {
          className: "ct-item",
          src: ctx.asset(it.image),
          alt: "",
          draggable: false,
        });
        img.classList.toggle("picked", i === picked);
        img.addEventListener("click", (e) => {
          e.stopPropagation();
          if (blocked) return;
          picked = picked === i ? -1 : i;
          render();
        });
        drag(img, i);
        zones[placed[i] ?? "middle"].append(img);
      });
      ok.hidden = placed.includes(null);
      ok.disabled = blocked;
    }

    function moveTo(i: number, zone: "left" | "right" | "middle") {
      if (blocked) return;
      placed[i] = zone === "middle" ? null : zone;
      picked = -1;
      instruction.classList.add("hidden");
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    for (const [name, z] of Object.entries(zones) as [
      "left" | "right" | "middle",
      HTMLElement,
    ][])
      z.addEventListener("click", () => {
        if (picked >= 0) moveTo(picked, name);
      });

    function zoneAt(x: number, y: number): "left" | "right" | "middle" | null {
      for (const [name, z] of Object.entries(zones) as [
        "left" | "right" | "middle",
        HTMLElement,
      ][]) {
        const r = z.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
          return name;
      }
      return null;
    }

    function drag(img: HTMLElement, i: number) {
      img.addEventListener("pointerdown", (e) => {
        if (blocked) return;
        e.preventDefault();
        const x0 = e.clientX;
        const y0 = e.clientY;
        let moved = false;
        const move = (m: PointerEvent) => {
          if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) > 6)
            moved = true;
          if (moved) {
            img.classList.add("dragging");
            img.style.translate = `${m.clientX - x0}px ${m.clientY - y0}px`;
          }
        };
        const up = (u: PointerEvent) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          if (!moved) return;
          img.addEventListener("click", (c) => c.stopImmediatePropagation(), {
            capture: true,
            once: true,
          });
          img.style.translate = "";
          img.classList.remove("dragging");
          const z = zoneAt(u.clientX, u.clientY);
          if (z) moveTo(i, z);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      });
    }

    function check() {
      if (blocked || placed.includes(null)) return;
      blocked = true;
      const good = countCorrect(items, placed);
      score.set(good, items.length);
      if (good === items.length) {
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      } else {
        ctx.bonus.bad(() => {
          blocked = false;
          render();
        }, "flower");
      }
    }

    ok.addEventListener("click", check);

    return {
      levelCount: lessons.length,
      setLevel,
      onSettingsChanged: () => setLevel(lessons.indexOf(current)),
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        const first = placed.indexOf(null);
        if (first >= 0 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          moveTo(
            picked >= 0 ? picked : first,
            e.key === "ArrowLeft" ? "left" : "right",
          );
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
