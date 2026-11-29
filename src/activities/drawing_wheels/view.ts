// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/drawing_wheels/DrawingWheels.qml: choose a
// wheel, a gear, the pencil and a color, and press play to roll the gear.
// Level 1 offers the upstream wheel/gear combinations, level 2 any teeth
// counts. The image is saved as an SVG (which can be opened again) and a PNG.

import "./drawing_wheels.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { fromSvg, gearAt, maxRounds, radius, serration, SETS, spikes, toSvg, toothLength, WHEEL_KEYS, WHEEL_THICKNESS, type Stroke } from "./engine";

const PALETTE = ["#000000", "#ffffff", "#7f7f7f", "#c43535", "#ff7f2a", "#ffcc00", "#7fbf3f", "#2a9d5c", "#2ad4ff", "#3366cc", "#7f3fbf", "#e84fa0", "#8b5a2b", "#f4c7a1"];

export const drawingWheelsEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("drawing-wheels");
    const res = (f: string) => ctx.asset(f.includes("/") ? f : `activities/drawing_wheels/resource/${f}`);
    const sketch = (f: string) => `activities/sketch/resource/${f}`;

    const base = el("canvas", { className: "dw-base" });
    const anim = el("canvas", { className: "dw-anim" });
    const guides = el("canvas", { className: "dw-guides" });
    const sheet = el("div", { className: "dw-sheet" }, base, anim, guides);
    const area = el("div", { className: "dw-area" }, sheet);
    const tool = (icon: string, label: string, extra = "") => {
      const b = el("button", { type: "button", className: `dw-tool ${extra}` }, el("img", { src: res(icon), alt: "" }));
      b.title = label;
      b.setAttribute("aria-label", label);
      return b;
    };
    const fileTool = tool(sketch("filesMenu.svg"), ctx.t("dwFile"));
    const wheelTool = tool("gear.svg", ctx.t("dwWheelGear"));
    const penTool = tool(sketch("brushTools.svg"), ctx.t("dwPen"));
    const colorTool = el("button", { type: "button", className: "dw-tool dw-color-tool" }, el("span"));
    colorTool.title = ctx.t("dwColor");
    colorTool.setAttribute("aria-label", ctx.t("dwColor"));
    const undoTool = tool(sketch("undo.svg"), ctx.t("dwUndo"));
    const redoTool = tool(sketch("undo.svg"), ctx.t("dwRedo"), "dw-mirror");
    const rounds = el("div", { className: "dw-rounds" }, el("div"), el("span"));
    const playTool = tool("play.svg", ctx.t("dwStart"));
    const eyeTool = tool("visible.svg", ctx.t("dwHide"));
    const tools = el("div", { className: "dw-tools" }, fileTool, wheelTool, penTool, colorTool, undoTool, redoTool, rounds, playTool, eyeTool);
    const panel = el("div", { className: "dw-panel" });
    const fileInput = el("input", { type: "file", accept: ".svg,image/svg+xml" });
    fileInput.hidden = true;
    root.append(area, tools, panel, fileInput);
    panel.hidden = true;

    const gBase = base.getContext("2d")!;
    const gAnim = anim.getContext("2d")!;
    const gGuides = guides.getContext("2d")!;

    let level = 0;
    let size = 300;
    let tooth = 1;
    let currentWheel = 0;
    let currentGear = 0;
    let wheelTeeth = 96;
    let gearTeeth = 30;
    let penWidth = 2;
    let penOpacity = 1;
    let penOffset = 40;
    let toothOffset = 0;
    let speed = 5;
    let color = "#000000";
    let background = "#ffffff";
    let newBackground = "#ffffff";
    let strokes: Stroke[] = [];
    let redo: Stroke[] = [];
    let wheelAngle = 0;
    let running = false;
    let current: Stroke | null = null;
    let raf = 0;
    let last = 0;
    let saved = true;
    let hidden = false;

    const rig = () => ({ wheelTeeth, gearTeeth, tooth, penOffset, toothOffset });
    const center = () => size / 2;
    const pencil = () => {
      const g = gearAt(rig(), wheelAngle);
      return [center() + g.px, center() + g.py] as [number, number];
    };

    function setupCanvas(c: HTMLCanvasElement, g: CanvasRenderingContext2D) {
      const dpr = window.devicePixelRatio || 1;
      c.width = c.height = Math.round(size * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = g.lineJoin = "round";
    }

    function layout(force = false) {
      const s = Math.floor(Math.min(area.clientWidth, area.clientHeight));
      if (s < 50 || (s === size && !force)) return;
      const k = s / size;
      for (const st of [...strokes, ...redo]) {
        st.points = st.points.map(([x, y]) => [x * k, y * k]);
        st.width *= k;
      }
      size = s;
      tooth = toothLength(size);
      sheet.style.width = sheet.style.height = `${size}px`;
      setupCanvas(base, gBase);
      setupCanvas(anim, gAnim);
      setupCanvas(guides, gGuides);
      clampPen();
      drawBase();
      drawGuides();
    }
    const ro = new ResizeObserver(() => layout());
    ro.observe(area);

    function strokePath(g: CanvasRenderingContext2D, s: Stroke) {
      if (s.points.length < 2) return;
      g.save();
      g.globalAlpha = s.opacity;
      g.strokeStyle = s.color;
      g.lineWidth = s.width;
      g.beginPath();
      g.moveTo(...s.points[0]);
      for (const p of s.points.slice(1)) g.lineTo(...p);
      g.stroke();
      g.restore();
    }

    function drawBase() {
      gBase.fillStyle = background;
      gBase.fillRect(0, 0, size, size);
      for (const s of strokes) strokePath(gBase, s);
      gAnim.clearRect(0, 0, size, size);
      updateTools();
    }

    function polygon(g: CanvasRenderingContext2D, pts: [number, number][], cx: number, cy: number, rot = 0) {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      g.moveTo(cx + pts[0][0] * c - pts[0][1] * s, cy + pts[0][0] * s + pts[0][1] * c);
      for (const [x, y] of pts.slice(1)) g.lineTo(cx + x * c - y * s, cy + x * s + y * c);
      g.closePath();
    }

    /** newWheel / newGear and the pencil, drawn over the image. */
    function drawGuides() {
      gGuides.clearRect(0, 0, size, size);
      if (hidden) return;
      const c = center();
      gGuides.save();
      gGuides.globalAlpha = 0.5;
      gGuides.beginPath();
      polygon(gGuides, serration(wheelTeeth + WHEEL_THICKNESS, tooth, true), c, c);
      polygon(gGuides, serration(wheelTeeth, tooth).reverse(), c, c);
      gGuides.fillStyle = "burlywood";
      gGuides.fill("evenodd");
      gGuides.strokeStyle = "blue";
      gGuides.lineWidth = 1;
      gGuides.stroke();
      gGuides.restore();
      gGuides.fillStyle = "#373737";
      gGuides.font = "11px sans-serif";
      gGuides.textAlign = "center";
      gGuides.fillText(String(wheelTeeth), c, c - radius(wheelTeeth + WHEEL_THICKNESS, tooth) + 11);
      const g = gearAt(rig(), wheelAngle);
      const rot = (g.rotation * Math.PI) / 180;
      gGuides.save();
      gGuides.globalAlpha = 0.5;
      gGuides.beginPath();
      polygon(gGuides, serration(gearTeeth, tooth), c + g.cx, c + g.cy, rot);
      gGuides.fillStyle = "beige";
      gGuides.fill();
      gGuides.strokeStyle = "blue";
      gGuides.stroke();
      gGuides.restore();
      // gearRadius and the pencil
      const [px, py] = pencil();
      gGuides.strokeStyle = "rgba(128,128,128,0.5)";
      gGuides.beginPath();
      gGuides.moveTo(c + g.cx, c + g.cy);
      gGuides.lineTo(c + g.cx - radius(gearTeeth, tooth) * Math.sin(rot), c + g.cy + radius(gearTeeth, tooth) * Math.cos(rot));
      gGuides.stroke();
      gGuides.beginPath();
      gGuides.arc(px, py, 1 + penWidth / 2, 0, Math.PI * 2);
      gGuides.fillStyle = color;
      gGuides.fill();
      gGuides.strokeStyle = "rgba(0,0,0,0.5)";
      gGuides.stroke();
    }

    function updateTools() {
      const busy = running;
      for (const b of [fileTool, wheelTool, penTool, colorTool]) b.disabled = busy;
      undoTool.disabled = busy || !strokes.length;
      redoTool.disabled = busy || !redo.length;
      (colorTool.firstElementChild as HTMLElement).style.background = color;
      const total = maxRounds(wheelTeeth, gearTeeth);
      (rounds.firstElementChild as HTMLElement).style.width = `${(Math.min(wheelAngle / 360, total) / total) * 100}%`;
      (rounds.lastElementChild as HTMLElement).textContent = String(total);
      const img = playTool.firstElementChild as HTMLImageElement;
      img.src = res(running ? "stop.svg" : "play.svg");
      playTool.title = ctx.t(running ? "dwStop" : "dwStart");
      (eyeTool.firstElementChild as HTMLImageElement).src = res(hidden ? "hidden.svg" : "visible.svg");
      eyeTool.title = ctx.t(hidden ? "dwShow" : "dwHide");
    }

    /** initGear: the gear back at the top of the wheel. */
    function initGear() {
      stop();
      wheelAngle = 0;
      clampPen();
      drawGuides();
      updateTools();
    }

    function clampPen() {
      const max = Math.max(10, Math.round((radius(gearTeeth, tooth) - WHEEL_THICKNESS) / 5) * 5);
      penOffset = Math.min(Math.max(10, penOffset), max);
      const lim = Math.abs(gearTeeth / maxRounds(wheelTeeth, gearTeeth));
      toothOffset = Math.min(Math.max(-lim, toothOffset), lim);
    }

    function start() {
      closePanel();
      running = true;
      saved = false;
      redo = [];
      current = { points: [pencil()], color, width: penWidth, opacity: penOpacity };
      anim.style.opacity = String(penOpacity);
      last = performance.now();
      raf = requestAnimationFrame(tick);
      updateTools();
    }

    function tick(now: number) {
      const steps = Math.floor((now - last) / speed);
      if (steps > 0) {
        last = now;
        const total = maxRounds(wheelTeeth, gearTeeth);
        let done = false;
        for (let i = 0; i < steps && !done; i++) {
          wheelAngle += 3;
          current!.points.push(pencil());
          if (wheelAngle / 360 >= total) {
            done = true;
            wheelAngle = 0;
          }
        }
        gAnim.clearRect(0, 0, size, size);
        strokePath(gAnim, { ...current!, opacity: 1 });
        drawGuides();
        updateTools();
        if (done) {
          stop();
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(raf);
      if (!running) return;
      running = false;
      if (current && current.points.length > 1) strokes.push(current);
      current = null;
      drawBase();
      drawGuides();
    }

    // Panels
    function closePanel() {
      panel.hidden = true;
      panel.replaceChildren();
    }
    function openPanel(...content: HTMLElement[]) {
      const close = el("button", { type: "button", className: "dialog-close" });
      close.setAttribute("aria-label", ctx.t("close"));
      close.addEventListener("click", closePanel);
      panel.replaceChildren(close, ...content);
      panel.hidden = false;
    }
    const slider = (label: string, min: number, max: number, step: number, value: number, onInput: (v: number) => void, left = "", right = "") => {
      const input = el("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(value) });
      const out = el("output", { textContent: String(value) });
      input.addEventListener("input", () => {
        out.textContent = input.value;
        onInput(Number(input.value));
      });
      return el("label", { className: "dw-slider" }, el("span", { textContent: label }), ...(left ? [el("small", { textContent: left })] : []), input, ...(right ? [el("small", { textContent: right })] : []), left ? el("span") : out);
    };
    const choice = (values: number[], selectedIndex: number, onPick: (i: number) => void) =>
      el(
        "div",
        { className: "dw-choices" },
        ...values.map((v, i) => {
          const b = el("button", { type: "button", className: `dw-choice${i === selectedIndex ? " selected" : ""}`, textContent: String(v) });
          b.addEventListener("click", () => onPick(i));
          return b;
        }),
      );
    const swatches = (selected: string, onPick: (c: string) => void) => {
      const custom = el("input", { type: "color", value: selected });
      custom.addEventListener("input", () => onPick(custom.value));
      return el(
        "div",
        { className: "dw-swatches" },
        ...PALETTE.map((c) => {
          const b = el("button", { type: "button", className: `dw-swatch${c === selected ? " selected" : ""}` });
          b.style.background = c;
          b.addEventListener("click", () => onPick(c));
          return b;
        }),
        custom,
      );
    };

    function wheelPanel() {
      const info = el("p", { className: "dw-info", textContent: ctx.t("dwSpikes").replace("%1", String(spikes(wheelTeeth, gearTeeth))) });
      const refresh = () => {
        initGear();
        wheelPanel();
      };
      const parts: HTMLElement[] = [];
      if (level === 0) {
        parts.push(
          el("h3", { textContent: ctx.t("dwWheel") }),
          choice(WHEEL_KEYS, currentWheel, (i) => {
            currentWheel = i;
            currentGear = Math.min(currentGear, SETS[i].gears.length - 1);
            wheelTeeth = SETS[i].wheel;
            gearTeeth = SETS[i].gears[currentGear];
            refresh();
          }),
          el("h3", { textContent: ctx.t("dwGear") }),
          choice(SETS[currentWheel].gears, currentGear, (i) => {
            currentGear = i;
            gearTeeth = SETS[currentWheel].gears[i];
            refresh();
          }),
        );
      } else {
        parts.push(
          slider(ctx.t("dwWheel"), 30, 96, 1, wheelTeeth, (v) => {
            wheelTeeth = v;
            gearTeeth = Math.min(gearTeeth, v);
            initGear();
            info.textContent = ctx.t("dwSpikes").replace("%1", String(spikes(wheelTeeth, gearTeeth)));
          }),
          slider(ctx.t("dwGear"), 10, 96, 1, gearTeeth, (v) => {
            gearTeeth = Math.min(v, wheelTeeth);
            initGear();
            info.textContent = ctx.t("dwSpikes").replace("%1", String(spikes(wheelTeeth, gearTeeth)));
          }),
        );
      }
      // timerValue: 16 (slow) to 2 (fast) ms per step.
      parts.push(info, slider(ctx.t("dwSpeed"), 2, 16, 1, 18 - speed, (v) => (speed = 18 - v), ctx.t("dwSlow"), ctx.t("dwFast")));
      openPanel(...parts);
    }

    function penPanel() {
      const maxOffset = Math.max(10, Math.round((radius(gearTeeth, tooth) - WHEEL_THICKNESS) / 5) * 5);
      const lim = Math.floor(Math.abs(gearTeeth / maxRounds(wheelTeeth, gearTeeth)));
      openPanel(
        slider(ctx.t("dwPenSize"), 1, 18, 1, penWidth, (v) => {
          penWidth = v;
          drawGuides();
        }),
        slider(ctx.t("dwOpacity"), 0.1, 1, 0.1, penOpacity, (v) => (penOpacity = v)),
        slider(ctx.t("dwOffset"), 10, maxOffset, 5, penOffset, (v) => {
          penOffset = v;
          drawGuides();
        }),
        slider(ctx.t("dwStartTooth"), -lim, lim, 1, toothOffset, (v) => {
          toothOffset = v;
          initGear();
        }),
      );
    }

    function colorPanel() {
      openPanel(
        swatches(color, (c) => {
          color = c;
          updateTools();
          drawGuides();
          colorPanel();
        }),
      );
    }

    function confirm(question: string, yes: () => void) {
      if (saved) {
        yes();
        return;
      }
      const y = el("button", { type: "button", className: "dw-button", textContent: ctx.t("dwYes") });
      const n = el("button", { type: "button", className: "dw-button", textContent: ctx.t("dwNo") });
      y.addEventListener("click", () => {
        closePanel();
        yes();
      });
      n.addEventListener("click", closePanel);
      openPanel(el("p", { className: "dw-info", textContent: ctx.t(question) }), el("div", { className: "dw-row" }, y, n));
    }

    function download(name: string, url: string) {
      const a = el("a", { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
    }

    function save() {
      const svg = toSvg(size, background, strokes);
      download("GCDrawingWheels.svg", URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
      base.toBlob((b) => b && download("GCDrawingWheels.png", URL.createObjectURL(b)));
      saved = true;
    }

    function newImage() {
      stop();
      background = newBackground;
      strokes = [];
      redo = [];
      saved = true;
      initGear();
      drawBase();
    }

    function filePanel() {
      const button = (label: string, icon: string, action: () => void) => {
        const b = el("button", { type: "button", className: "dw-button" }, el("img", { src: res(sketch(icon)), alt: "" }), el("span", { textContent: ctx.t(label) }));
        b.addEventListener("click", action);
        return b;
      };
      openPanel(
        button("dwSave", "fileSave.svg", () => {
          closePanel();
          save();
        }),
        button("dwOpen", "fileOpen.svg", () => confirm("dwErase", () => fileInput.click())),
        button("dwNew", "fileNew.svg", () => {
          closePanel();
          confirm("dwErase", newImage);
        }),
        el("h3", { textContent: ctx.t("dwBackground") }),
        swatches(newBackground, (c) => {
          newBackground = c;
          filePanel();
        }),
      );
    }

    fileInput.addEventListener("change", async () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (!f) return;
      const img = fromSvg(await f.text(), size);
      if (!img) return;
      closePanel();
      stop();
      background = img.background;
      strokes = img.strokes;
      redo = [];
      saved = true;
      drawBase();
    });

    fileTool.addEventListener("click", filePanel);
    wheelTool.addEventListener("click", wheelPanel);
    penTool.addEventListener("click", penPanel);
    colorTool.addEventListener("click", colorPanel);
    playTool.addEventListener("click", () => (running ? stop() : start()));
    eyeTool.addEventListener("click", () => {
      hidden = !hidden;
      drawGuides();
      updateTools();
    });
    const undo = () => {
      if (running || !strokes.length) return;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      redo.push(strokes.pop()!);
      saved = false;
      drawBase();
    };
    const redoAction = () => {
      if (running || !redo.length) return;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      strokes.push(redo.pop()!);
      drawBase();
    };
    undoTool.addEventListener("click", undo);
    redoTool.addEventListener("click", redoAction);
    // Ctrl + Z / Y / S / O, as upstream (the shell leaves Ctrl keys to the page).
    const onCtrl = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "z") undo();
      else if (k === "y") redoAction();
      else if (k === "s") save();
      else if (k === "o") fileInput.click();
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onCtrl);

    return {
      levelCount: 2,
      setLevel(i) {
        level = i;
        stop();
        closePanel();
        currentWheel = currentGear = 0;
        wheelTeeth = SETS[0].wheel;
        gearTeeth = SETS[0].gears[0];
        layout(true);
        newImage();
      },
      onKey(e) {
        if (e.key === "Escape" && !panel.hidden) {
          closePanel();
          return true;
        }
        if (e.key === " " && panel.hidden) {
          playTool.click();
          return true;
        }
        return false;
      },
      destroy() {
        cancelAnimationFrame(raf);
        ro.disconnect();
        document.removeEventListener("keydown", onCtrl);
      },
    };
  },
};
