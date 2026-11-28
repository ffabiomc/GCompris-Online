// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/number_sequence/NumberSequence.qml.

import "./number_sequence.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { voiceText } from "../memory/engine";
import { hitPoint, Sequence, SIZE, type SequenceLevel } from "./engine";

const SVG = "http://www.w3.org/2000/svg";

export const numberSequenceEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as SequenceLevel[]);
    const mode = String(ctx.info.options.mode);
    const res = String(ctx.info.options.resource);
    const showNumbers = Boolean(ctx.info.options.pointTextVisible);
    const drawMode = mode === "drawletters" || mode === "drawnumbers";
    // clickanddraw/drawletters/drawnumbers highlight the next point.
    const highlightNext = mode !== "number_sequence";

    const root = ctx.root;
    root.classList.add("number-sequence");
    root.style.backgroundImage = `url("${ctx.asset("activities/number_sequence/background-wood.svg")}")`;

    const picture = el("img", { className: "ns-picture", alt: "" });
    const lines = document.createElementNS(SVG, "svg");
    lines.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
    lines.classList.add("ns-lines");
    const points = el("div", { className: "ns-points" });
    const board = el("div", { className: "ns-board" }, picture, lines, points);
    root.append(board);

    let level = 0;
    let seq: Sequence;
    let nodes: HTMLElement[] = [];
    let done = false;

    function layout() {
      const size = Math.min(root.clientWidth, root.clientHeight - root.clientHeight * 0.02 - barHeight());
      board.style.width = board.style.height = `${Math.max(100, size)}px`;
      board.style.setProperty("--board", `${Math.max(100, size)}px`);
    }
    const barHeight = () => (root.parentElement?.querySelector(".bar") as HTMLElement | null)?.offsetHeight ?? 0;
    const resize = new ResizeObserver(layout);
    resize.observe(root);

    function pointImage(i: number): string {
      if (i === seq.next && highlightNext) return showNumbers ? "bluepoint.svg" : "bluepointHighlight.svg";
      return showNumbers ? "bluepoint.svg" : "greenpoint.svg";
    }

    function refreshPoints() {
      nodes.forEach((node, i) => {
        const visible =
          i >= seq.next &&
          // The last point is the first one again: hidden until the drawing starts.
          !((mode === "clickanddraw" || mode === "number_sequence") && i === seq.count - 1 && seq.next === 0);
        node.hidden = !visible || done;
        node.classList.toggle("next", i === seq.next);
        node.style.backgroundImage = `url("${ctx.asset(res + pointImage(i))}")`;
      });
    }

    function setLevel(index: number) {
      level = index;
      const lv = levels[level];
      seq = new Sequence(lv);
      done = false;
      picture.src = ctx.asset(res + lv.imageName1);
      lines.replaceChildren();
      nodes = lv.coordinates.map(([x, y], i) => {
        const node = el("span", { className: "ns-point" });
        node.style.left = `${(x / SIZE) * 100}%`;
        node.style.top = `${(y / SIZE) * 100}%`;
        node.style.zIndex = String(1000 - i);
        if (showNumbers) node.textContent = String(i + 1);
        points.append(node);
        return node;
      });
      points.replaceChildren(...nodes);
      refreshPoints();
      layout();
      if (drawMode && lv.sound) say(lv.sound);
    }

    function say(sound: SequenceLevel["sound"]) {
      if (!sound) return;
      if (typeof sound === "string") ctx.sounds.playFile(sound);
      else ctx.voices.play(sound.voice, voiceText(sound.voice));
    }

    function tryPoint(clientX: number, clientY: number) {
      if (done) return;
      const r = board.getBoundingClientRect();
      const scale = SIZE / r.width;
      const x = (clientX - r.left) * scale;
      const y = (clientY - r.top) * scale;
      // Upstream hit box: the point image (8 % of the board for the next point); at least 22 px for fingers.
      const radius = Math.max(SIZE * 0.045, 22 * scale);
      const i = hitPoint(seq.level, x, y, radius, seq.next);
      if (i < 0) return;
      const r2 = seq.click(i);
      if (!r2.accepted) return;
      ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
      if (r2.segment !== undefined) {
        const [x1, y1] = seq.level.coordinates[r2.segment];
        const [x2, y2] = seq.level.coordinates[r2.segment + 1];
        const line = document.createElementNS(SVG, "line");
        Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => line.setAttribute(k, String(v)));
        lines.append(line);
      }
      if (r2.done) {
        done = true;
        lines.replaceChildren();
        picture.src = ctx.asset(res + seq.level.imageName2);
        if (drawMode) say(seq.level.sound);
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      }
      refreshPoints();
    }

    // MultiPointTouchArea upstream: pressing or sliding over the next point both count.
    let pressed = false;
    board.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      pressed = true;
      board.setPointerCapture?.(e.pointerId);
      tryPoint(e.clientX, e.clientY);
    });
    board.addEventListener("pointermove", (e) => pressed && tryPoint(e.clientX, e.clientY));
    const release = () => (pressed = false);
    board.addEventListener("pointerup", release);
    board.addEventListener("pointercancel", release);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        // Keyboard: Enter/Space clicks the next point.
        if ((e.key === "Enter" || e.key === " ") && !done) {
          const node = nodes[seq.next];
          const r = node.getBoundingClientRect();
          tryPoint(r.left + r.width / 2, r.top + r.height / 2);
          return true;
        }
        return false;
      },
      destroy() {
        resize.disconnect();
      },
    };
  },
};
