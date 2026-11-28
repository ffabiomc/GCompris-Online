// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/gnumch-equality/Gnumch.qml, Creature.qml,
// TopPanel.qml, Warning.qml and WarnMonster.qml.

import "./gnumch.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import {
  BUILTIN_LEVELS, CELLS, DOWN, LEFT, RIGHT, SIZE, UP, atEdge, divisors, evaluate, genCell, isCorrect, levelDone, makeLevel,
  moveMonster, spawnDelay, spawnMonster, step, turn,
  type Cell, type Direction, type GnumchDataset, type GnumchType, type Level, type Monster, type Operator,
} from "./engine";

const RES = "activities/gnumch-equality/resource/";
const MOVE_MS = 2000; // timerMove in Monster.qml
const ANIM_MS = 300; // Behavior on x / y
const FRAMES: Record<string, number> = { muncher: 4, reggie: 3, diaper: 3, eater: 3, fraidy: 3, smarty: 3 };
const SHOW_OP: Record<string, string> = { " + ": " + ", " - ": " − ", " * ": " × ", " / ": " ÷ " };

interface LiveMonster {
  data: Monster;
  node: HTMLElement;
  timer: number;
}

export const gnumchEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const type = ctx.info.options.type as GnumchType;
    const datasets = levelFiles.flatMap((f) => f.data as GnumchDataset[]);
    const levelCount = datasets.length || BUILTIN_LEVELS;

    const root = ctx.root;
    root.classList.add("gnumch");
    root.style.backgroundImage = `url("${ctx.asset("activities/babymatch/backgroundW01.svg")}")`;

    const grid = el("div", { className: "gn-grid" });
    const goalText = el("div", { className: "gn-goal" });
    const lifeIcon = el("img", { className: "gn-life", src: ctx.asset(RES + "muncherIcon.svg"), alt: "" });
    const panel = el("div", { className: "gn-panel" }, goalText, lifeIcon);
    const warning = el("button", { type: "button", className: "gn-warning" });
    const troggle = el("div", { className: "gn-troggle", textContent: ctx.t("gnumchTroggle") });
    troggle.setAttribute("aria-live", "assertive");
    root.append(el("div", { className: "gn-area" }, grid, panel), warning, troggle);

    let level: Level;
    let cells: Cell[] = [];
    let cellNodes: HTMLElement[] = [];
    let muncher = 0;
    let muncherNode: HTMLElement;
    let alive = true; // muncher visible and movable
    let life = true; // one extra life per level
    let monsters: LiveMonster[] = [];
    let timers: number[] = [];
    let spawnTimer = 0;
    let finished = false;

    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(fn, ms);
      timers.push(t);
      return t;
    };

    function sprite(kind: string, index: number): HTMLElement {
      // Wrapper = one cell (moves with translate); inner square = sprite sheet.
      const img = el("div", { className: "gn-sprite" });
      img.style.backgroundImage = `url("${ctx.asset(RES + kind + ".svg")}")`;
      img.style.backgroundSize = `${FRAMES[kind] * 100}% 100%`;
      const node = el("div", { className: `gn-creature gn-${kind}` }, img);
      place(node, index);
      return node;
    }

    function place(node: HTMLElement, index: number, offGrid?: Direction) {
      let col = index % SIZE;
      let row = Math.floor(index / SIZE);
      if (offGrid !== undefined) {
        if (offGrid === RIGHT) col++;
        if (offGrid === LEFT) col--;
        if (offGrid === DOWN) row++;
        if (offGrid === UP) row--;
      }
      node.style.translate = `${col * 100}% ${row * 100}%`;
    }

    /** Eating animation: frames played twice, 50 ms each (Creature.qml). */
    function chew(node: HTMLElement, kind: string) {
      const n = FRAMES[kind];
      const img = node.firstElementChild as HTMLElement;
      let f = 0;
      const tick = () => {
        img.style.backgroundPosition = `${((f % n) / (n - 1)) * 100}% 0`;
        if (++f <= n * 2) later(50, tick);
        else img.style.backgroundPosition = "0 0";
      };
      tick();
    }

    function cellText(c: Cell): string {
      return c.number2 === -1 ? String(c.number1) : `${c.number1}${SHOW_OP[level.operator] ?? level.operator}${c.number2}`;
    }

    function renderCell(i: number) {
      const c = cells[i];
      cellNodes[i].textContent = c.show ? cellText(c) : "";
    }

    function goalLabel(): string {
      const key = { equality: "gnumchEqual", inequality: "gnumchNotEqual", factors: "gnumchFactor", multiples: "gnumchMultiple", primes: "gnumchPrimes" }[type];
      return ctx.t(key).replace("%1", String(level.goal));
    }

    // ------------------------------------------------------------- level

    function stopLevel() {
      timers.forEach(clearTimeout);
      timers = [];
      clearTimeout(spawnTimer);
      for (const m of monsters) {
        clearInterval(m.timer);
        m.node.remove();
      }
      monsters = [];
      warning.classList.remove("show");
      troggle.classList.remove("show");
    }

    function setLevel(index: number) {
      stopLevel();
      finished = false;
      level = makeLevel(type, index, datasets[index]);
      cells = Array.from({ length: CELLS }, () => genCell(level));
      grid.replaceChildren();
      cellNodes = cells.map((_, i) => {
        const node = el("div", { className: "gn-cell" });
        node.style.gridArea = `${Math.floor(i / SIZE) + 1} / ${(i % SIZE) + 1}`;
        grid.append(node);
        return node;
      });
      cells.forEach((_, i) => renderCell(i));
      muncher = 0;
      muncherNode = sprite("muncher", 0);
      grid.append(muncherNode);
      alive = true;
      life = true;
      lifeIcon.hidden = false;
      goalText.textContent = goalLabel();
      if (level.withMonsters) scheduleSpawn();
    }

    // ---------------------------------------------------------- monsters

    function scheduleSpawn() {
      const delay = spawnDelay();
      // timerActivateWarn: the warning appears 2 s before the monster, for 3 s.
      later(Math.max(0, delay - 2000), () => {
        troggle.classList.add("show");
        later(3000, () => troggle.classList.remove("show"));
      });
      spawnTimer = window.setTimeout(() => {
        spawn();
        scheduleSpawn();
      }, delay);
    }

    function spawn() {
      const data = spawnMonster(level.index);
      const node = sprite(data.kind, data.index);
      grid.append(node);
      const live: LiveMonster = { data, node, timer: 0 };
      monsters.push(live);
      arrived(live);
      live.timer = window.setInterval(() => {
        if (!alive) return; // frozen while the warning is shown
        moveMonster(data);
        if (data.leaving) {
          place(node, data.index, data.direction);
          node.classList.add("leaving");
          clearInterval(live.timer);
          later(500, () => {
            node.remove();
            monsters = monsters.filter((m) => m !== live);
          });
          return;
        }
        place(node, data.index);
        later(ANIM_MS, () => arrived(live));
      }, MOVE_MS);
    }

    /** A monster reached a cell (monsterCheckCell and each monster's onMovingOnChanged). */
    function arrived(m: LiveMonster) {
      if (!monsters.includes(m) || finished) return;
      const d = m.data;
      if (d.index === muncher && alive) {
        chew(m.node, d.kind);
        ctx.sounds.playFile(RES + "eat.wav");
        caught(-1);
        return;
      }
      if (d.kind === "diaper") {
        cells[d.index] = genCell(level);
        renderCell(d.index);
      } else if (d.kind === "eater" && Math.random() > 0.666) {
        cells[d.index].show = false;
        renderCell(d.index);
        if (levelDone(level, cells)) win();
      }
      turn(d, muncher);
    }

    // ----------------------------------------------------------- muncher

    function moveMuncher(d: Direction) {
      if (!alive || finished || atEdge(muncher, d)) return;
      muncher = step(muncher, d);
      place(muncherNode, muncher);
      ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      if (monsters.some((m) => m.data.index === muncher && !m.data.leaving)) caught(-1);
    }

    function eat() {
      if (!alive || finished) return;
      const c = cells[muncher];
      if (!c.show) return;
      chew(muncherNode, "muncher");
      ctx.sounds.playFile(RES + "eat.wav");
      c.show = false;
      renderCell(muncher);
      if (isCorrect(level, c)) {
        if (levelDone(level, cells)) win();
      } else {
        caught(muncher, c);
      }
    }

    function win() {
      finished = true;
      stopLevel();
      ctx.bonus.good(() => ctx.nextLevel(), "gnu");
    }

    // ---------------------------------------------------------- warnings

    function caught(index: number, cell?: Cell) {
      if (!alive) return;
      alive = false;
      muncherNode.classList.add("gone");
      clearTimeout(spawnTimer);
      warning.innerHTML = fault(index, cell) + `<p class="gn-continue">${escape(ctx.t("gnumchContinue"))}</p>`;
      warning.classList.add("show");
      warning.focus();
    }

    function escape(s: string): string {
      return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    const list = (ns: number[]) => `<ul>${ns.map((n) => `<li>${n}</li>`).join("")}</ul>`;

    /** setFault in Warning.qml. Translations come from upstream .po files; numbers are ours. */
    function fault(index: number, cell?: Cell): string {
      if (index === -1 || !cell) return `<p>${escape(ctx.t("gnumchEaten"))}</p>`;
      let html = `<p>${escape(ctx.t("gnumchWrong"))}</p>`;
      const a = cell.number1;
      if (type === "equality" || type === "inequality") {
        const op = level.operator as Operator;
        html += `<p class="gn-expr">${a}${SHOW_OP[op]}${cell.number2} = ${evaluate(op, a, cell.number2)}</p>`;
      } else if (type === "primes") {
        html += a === 1 ? `<p>${escape(ctx.t("gnumchOneNotPrime"))}</p>` : `<p>${escape(ctx.t("gnumchNonPrime")).replace("%1", String(a)).replace("%2", list(divisors(a)))}</p>`;
      } else if (type === "factors") {
        const t = ctx.t("gnumchFactorFault");
        html += `<p>${escape(t).replace("%1", String(a)).replace("%2", String(a * 2)).replace("%3", String(a * 3)).replace("%4", String(level.goal)).replace("%5", String(a))}</p>`;
      } else if (type === "multiples") {
        html += `<p>${escape(ctx.t("gnumchDivisors")).replace("%1", String(a)).replace("%2", list(divisors(a, 1, Math.min(a, level.goal * 6 - 1))))}</p>`;
      }
      return html;
    }

    /** hideWarning upstream: use the spare life, or lose the level. */
    function dismiss() {
      if (!warning.classList.contains("show")) return;
      warning.classList.remove("show");
      if (life) {
        life = false;
        lifeIcon.hidden = true;
        for (const m of monsters) {
          clearInterval(m.timer);
          m.node.remove();
        }
        monsters = [];
        muncher = 0;
        place(muncherNode, 0);
        muncherNode.classList.remove("gone");
        alive = true;
        if (level.withMonsters) scheduleSpawn();
      } else {
        finished = true;
        stopLevel();
        ctx.bonus.bad(() => setLevel(level.index), "gnu");
      }
    }
    warning.addEventListener("click", dismiss);

    // -------------------------------------------------------------- touch
    // MultiPointTouchArea upstream: a swipe moves; a tap moves towards the
    // tap, or eats when tapping the muncher itself.
    let start: { x: number; y: number } | null = null;
    grid.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY };
    });
    grid.addEventListener("pointerup", (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      start = null;
      const min = 20;
      if (Math.abs(dx) > min && Math.abs(dx) > Math.abs(dy)) return moveMuncher(dx > 0 ? RIGHT : LEFT);
      if (Math.abs(dy) > min && Math.abs(dy) > Math.abs(dx)) return moveMuncher(dy > 0 ? DOWN : UP);
      const r = muncherNode.getBoundingClientRect();
      if (e.clientX > r.right) moveMuncher(RIGHT);
      else if (e.clientX < r.left) moveMuncher(LEFT);
      else if (e.clientY < r.top) moveMuncher(UP);
      else if (e.clientY > r.bottom) moveMuncher(DOWN);
      else eat();
    });

    return {
      levelCount,
      setLevel,
      onKey(e) {
        const dirs: Record<string, Direction> = { ArrowRight: RIGHT, ArrowLeft: LEFT, ArrowDown: DOWN, ArrowUp: UP };
        if (e.key in dirs) {
          moveMuncher(dirs[e.key]);
          return true;
        }
        if (e.key === " ") {
          eat();
          return true;
        }
        if (e.key === "Enter") {
          dismiss();
          return true;
        }
        return false;
      },
      destroy() {
        finished = true;
        stopLevel();
      },
    };
  },
};
