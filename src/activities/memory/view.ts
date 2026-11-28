// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/memory/MemoryCommon.qml and CardItem.qml.

import "./memory.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile, Translated } from "../../core/types";
import { buildCards, MemoryGame, voiceText, type Card, type MemoryLevel, type Text } from "./engine";

const RES = "activities/memory/resource/";
const FLIP_MS = 750; // rotation animation upstream
const LOOK_MS = 1500; // animationTimer upstream: time to look at a card

export const memoryEngine: Engine = {
  settings: (info) =>
    info.options.playerMode
      ? [
          {
            type: "choice",
            key: "players",
            label: "mode",
            default: 1,
            choices: [
              { value: 1, label: "onePlayer" },
              { value: 2, label: "twoPlayers" },
            ],
          },
        ]
      : [],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as MemoryLevel[]);
    const withTux = Boolean(ctx.info.options.withTux);
    const root = ctx.root;
    root.classList.add("memory");
    root.style.backgroundImage = `url("${ctx.asset(RES + "background.svg")}")`;

    const grid = el("div", { className: "memory-grid" });
    const scoreArea = el("div", { className: "memory-scores" });
    root.append(grid, scoreArea);

    let level = 0;
    let game: MemoryGame;
    let nodes: HTMLButtonElement[] = [];
    let timers: number[] = [];
    let busy = false; // a pair is being looked at / Tux is playing
    let focusIndex = 0;

    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const clearTimers = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };

    const mode = (): "solo" | "tux" | "two" => (withTux ? "tux" : ctx.settings.players === 2 ? "two" : "solo");

    function textOf(t: Text): string {
      if (typeof t === "object") return ctx.tr(t as Translated);
      return String(t);
    }

    function faceNode(card: Card): HTMLElement {
      const front = el("div", { className: "memory-face" });
      front.style.backgroundImage = `url("${ctx.asset(RES + "emptycard.svg")}")`;
      const content = el("div", { className: "memory-content" });
      if (card.face.image) content.append(el("img", { src: ctx.asset(card.face.image), alt: "" }));
      for (const r of card.face.repeater) {
        const img = el("img", { className: "memory-repeat", src: ctx.asset(r.itemSource), alt: "" });
        Object.assign(img.style, {
          left: `${r.itemX * 100}%`,
          top: `${r.itemY * 100}%`,
          width: `${r.itemSize * 100}%`,
          rotate: `${r.itemRotation}deg`,
        });
        content.append(img);
      }
      const text = textOf(card.face.text);
      if (text) {
        const span = el("span", { className: "memory-text", textContent: text });
        // Text.Fit upstream: short texts (numbers, "7 + 3") stay on one line;
        // longer ones wrap and shrink with their longest word.
        const oneLine = text.length <= 9;
        const len = oneLine ? Math.max(1.5, text.length * 0.85) : Math.max(...text.split(/\s+/).map((w) => w.length), text.length / 2.5);
        span.classList.toggle("one-line", oneLine);
        span.style.setProperty("--len", String(len));
        content.append(span);
      }
      front.append(content);
      return front;
    }

    function label(card: Card): string {
      const text = textOf(card.face.text);
      if (text) return text;
      if (card.face.image) return card.face.image.split("/").pop()!.replace(/\.\w+$/, "").replace(/^\d+_/, "");
      return "♪";
    }

    function layout() {
      const lv = levels[level];
      if (!lv) return;
      const w = grid.clientWidth / lv.columns;
      const h = grid.clientHeight / lv.rows;
      // cardImageWidth / Height upstream: 1 : 1.4 cards fitting the cell.
      const margin = Math.min(w, h) * 0.08;
      const cw = Math.min(w - margin, (h - margin) / 1.4);
      const ch = cw * 1.4;
      grid.style.setProperty("--card-w", `${cw}px`);
      grid.style.setProperty("--card-h", `${ch}px`);
    }
    const resize = new ResizeObserver(layout);
    resize.observe(grid);

    function renderScores() {
      const m = mode();
      scoreArea.hidden = m === "solo";
      if (m === "solo") return;
      scoreArea.replaceChildren(
        ...[0, 1].map((p) =>
          el(
            "div",
            { className: `memory-player${game.turn === p ? " active" : ""}` },
            el("img", { src: ctx.asset(RES + (p === 0 ? "child.svg" : "tux.svg")), alt: "" }),
            el("span", { textContent: String(game.scores[p]) }),
          ),
        ),
      );
    }

    function setLevel(index: number) {
      clearTimers();
      level = index;
      const lv = levels[level];
      game = new MemoryGame(buildCards(lv), mode());
      busy = false;
      focusIndex = 0;
      grid.style.gridTemplateColumns = `repeat(${lv.columns}, 1fr)`;
      grid.style.gridTemplateRows = `repeat(${lv.rows}, 1fr)`;
      nodes = game.cards.map((card, i) => {
        const back = el("div", { className: "memory-back" });
        back.style.backgroundImage = `url("${ctx.asset(RES + "backcard.svg")}")`;
        const inner = el("div", { className: "memory-inner" }, back, faceNode(card));
        const node = el("button", { type: "button", className: "memory-card" }, inner);
        node.setAttribute("aria-label", "?");
        node.addEventListener("click", () => userSelect(i));
        node.addEventListener("focus", () => (focusIndex = i));
        return node;
      });
      grid.replaceChildren(...nodes);
      renderScores();
      layout();
    }

    function userSelect(i: number) {
      if (busy || (mode() === "tux" && game.turn === 1)) return;
      flip(i);
    }

    /** selected() upstream: show the card, then look at it for 1.5 s. */
    function flip(i: number) {
      if (!game.canSelect(i)) return;
      game.select(i);
      const card = game.cards[i];
      nodes[i].classList.add("flipped");
      nodes[i].setAttribute("aria-label", label(card));
      ctx.sounds.playFile(RES + "card_flip.wav");
      const sound = card.face.sound;
      if (sound) {
        later(FLIP_MS, () => {
          if (typeof sound === "string") ctx.sounds.playFile(sound);
          else ctx.voices.play(sound.voice, voiceText(sound.voice));
        });
      }
      if (game.selected.length === 2) {
        busy = true;
        later(LOOK_MS, resolve);
      }
    }

    function resolve() {
      const [a, b] = game.selected;
      const r = game.resolve();
      busy = false;
      if (r.match) {
        for (const i of [a, b]) {
          nodes[i].classList.add("found");
          nodes[i].disabled = true;
          stars(nodes[i]);
        }
      } else {
        for (const i of [a, b]) {
          nodes[i].classList.remove("flipped");
          nodes[i].setAttribute("aria-label", "?");
        }
      }
      renderScores();
      if (r.done) {
        busy = true;
        if (game.childWon) {
          ctx.sounds.playFile("core/resource/sounds/win.wav");
          ctx.bonus.good(() => ctx.nextLevel(), "flower");
        } else {
          // youLoose + repeatCurrentLevel upstream
          ctx.bonus.bad(() => setLevel(level), "flower");
        }
        return;
      }
      if (r.match && !(mode() === "tux" && r.turn === 1)) ctx.sounds.playFile("core/resource/sounds/win.wav");
      if (mode() === "tux" && r.turn === 1) tuxPlay();
    }

    /** Tux flips two cards, one after the other. */
    function tuxPlay() {
      busy = true;
      later(600, () => {
        flip(game.tuxChoice(level, levels.length));
        later(900, () => flip(game.tuxChoice(level, levels.length)));
      });
    }

    // ParticleSystemStarLoader upstream: a few stars burst from a found card.
    function stars(node: HTMLElement) {
      const r = node.getBoundingClientRect();
      const g = root.getBoundingClientRect();
      for (let k = 0; k < 8; k++) {
        const star = el("span", { className: "memory-star", textContent: "★" });
        const angle = (k / 8) * Math.PI * 2;
        star.style.left = `${r.left - g.left + r.width / 2}px`;
        star.style.top = `${r.top - g.top + r.height / 2}px`;
        star.style.setProperty("--dx", `${Math.cos(angle) * r.width * 0.7}px`);
        star.style.setProperty("--dy", `${Math.sin(angle) * r.width * 0.7}px`);
        star.addEventListener("animationend", () => star.remove());
        root.append(star);
      }
    }

    function moveFocus(dx: number, dy: number) {
      const cols = levels[level].columns;
      const n = nodes.length;
      let i = focusIndex;
      for (let step = 0; step < n; step++) {
        i = dy ? (i + dy * cols + n) % n : (i + dx + n) % n;
        if (!game.found[i]) break;
      }
      focusIndex = i;
      nodes[i].focus();
    }

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onSettingsChanged() {
        setLevel(level);
      },
      onKey(e) {
        switch (e.key) {
          case "ArrowLeft":
            moveFocus(-1, 0);
            return true;
          case "ArrowRight":
            moveFocus(1, 0);
            return true;
          case "ArrowUp":
            moveFocus(0, -1);
            return true;
          case "ArrowDown":
            moveFocus(0, 1);
            return true;
          case " ":
          case "Enter":
            userSelect(focusIndex);
            return true;
        }
        return false;
      },
      destroy() {
        clearTimers();
        resize.disconnect();
      },
    };
  },
};
