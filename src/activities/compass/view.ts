// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/compass/Compass.qml and TheCompass.qml.
// Drag the leg without the pen to move the compass, the other leg or the
// circle around the pen to open it, the pencil to turn and draw (right
// button: turn without drawing), the hinge to turn without drawing. Ctrl
// inverts the snap to the grid. Template mode shows the steps of a figure;
// free mode lets choose the canvas size and the grid spacing.

import "./compass.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { angleDelta, distance, fromSvg, hinge, penTo, rotateAround, snap, stepArc, toSvg, type Arc, type CompassLevel, type Pt } from "./engine";

const TEMPLATE = 1;
const FREE = 2;
const PALETTE = ["#000000", "#7f7f7f", "#c43535", "#ff7f2a", "#ffcc00", "#7fbf3f", "#2a9d5c", "#2ad4ff", "#3366cc", "#7f3fbf", "#e84fa0", "#8b5a2b"];

type Grab = { kind: "move" | "pen" | "draw" | "turn"; last: Pt; id: number; offset: Pt; start: number; turned: number; min: number; max: number } | null;

export const compassEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "ssSelectMode",
      default: TEMPLATE,
      choices: [
        { value: TEMPLATE, label: "cpTemplateMode" },
        { value: FREE, label: "cpFreeMode" },
      ],
    },
  ],
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as CompassLevel[]);
    const root = ctx.root;
    root.classList.add("compass");
    const res = (f: string) => ctx.asset(`activities/compass/resource/${f}`);
    const sketch = (f: string) => ctx.asset(`activities/sketch/resource/${f}`);
    const templateMode = () => (ctx.settings.mode ?? TEMPLATE) === TEMPLATE;
    const images = Object.fromEntries(["leg", "pen"].map((n) => [n, Object.assign(new Image(), { src: res(`${n}.svg`) })])) as Record<string, HTMLImageElement>;

    // Steps bar (template mode)
    const prev = el("button", { type: "button", className: "cp-step-btn", textContent: "◀" });
    const next = el("button", { type: "button", className: "cp-step-btn", textContent: "▶" });
    const title = el("span", { className: "cp-title" });
    const allSteps = el("button", { type: "button", className: "cp-toggle" });
    prev.title = ctx.t("cpPrev");
    next.title = ctx.t("cpNext");
    const steps = el("div", { className: "cp-steps" }, prev, title, next, allSteps);

    const canvas = el("canvas", { className: "cp-canvas" });
    const area = el("div", { className: "cp-area" }, canvas);
    const tool = (icon: string, label: string, extra = "") => {
      const b = el("button", { type: "button", className: `cp-tool ${extra}` }, el("img", { src: icon, alt: "" }));
      b.title = label;
      b.setAttribute("aria-label", label);
      return b;
    };
    const fileTool = tool(sketch("filesMenu.svg"), ctx.t("cpFile"));
    const compassTool = tool(res("compass.svg"), ctx.t("cpSettings"));
    const penTool = tool(sketch("brushTools.svg"), ctx.t("cpPen"));
    const undoTool = tool(sketch("undo.svg"), ctx.t("dwUndo"));
    const redoTool = tool(sketch("undo.svg"), ctx.t("dwRedo"), "cp-mirror");
    const templateTool = tool(ctx.asset("activities/drawing_wheels/resource/visible.svg"), ctx.t("cpHideTemplate"));
    const gridTool = tool(ctx.asset("activities/drawing_wheels/resource/visible.svg"), ctx.t("cpHideCompass"));
    const tools = el("div", { className: "cp-tools" }, fileTool, compassTool, penTool, undoTool, redoTool, templateTool, gridTool);
    const panel = el("div", { className: "cp-panel" });
    panel.hidden = true;
    const fileInput = el("input", { type: "file", accept: ".svg,image/svg+xml" });
    fileInput.hidden = true;
    root.append(steps, area, tools, panel, fileInput);
    const g = canvas.getContext("2d")!;

    let level: CompassLevel = { title: "", size: 800, gridStep: 50, steps: [] };
    let levelIndex = 0;
    let viewSize = 800;
    let gridStep = 50;
    let freeSize = 800;
    let freeGrid = 50;
    let step = 0;
    let showAll = false;
    let showTemplate = true;
    let showCompass = true;
    let showGrid = true;
    let magnetism = true;
    let background = "#ffffff";
    let newBackground = "#ffffff";
    let color = "#000000";
    let penWidth = 10;
    let penOpacity = 1;
    let arcs: Arc[] = [];
    let redo: Arc[] = [];
    let saved = true;
    let tip: Pt = { x: 0, y: 0 };
    let pen: Pt = { x: -100, y: 0 };
    let live: Arc | null = null;
    let grab: Grab = null;
    let px = 300;

    const legLength = () => viewSize / 3;
    const legWidth = () => viewSize / 15;
    const dragZone = () => Math.max(viewSize / 10, penWidth);
    const k = () => px / viewSize;
    const toWorld = (e: PointerEvent): Pt => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / k() - viewSize / 2, y: (e.clientY - r.top) / k() - viewSize / 2 };
    };
    /** The pencil grab point, beside the pen, away from the hinge. */
    const pencilAt = (): Pt => {
      const h = hinge(tip, pen, legLength());
      const len = distance(h, pen) || 1;
      const ux = (pen.x - h.x) / len;
      const uy = (pen.y - h.y) / len;
      return { x: pen.x - ux * legWidth() * 1.4 + uy * legWidth() * 1.1, y: pen.y - uy * legWidth() * 1.4 - ux * legWidth() * 1.1 };
    };

    function layout() {
      const s = Math.floor(Math.min(area.clientWidth, area.clientHeight));
      if (s < 50) return;
      px = s;
      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = canvas.style.height = `${s}px`;
      canvas.width = canvas.height = Math.round(s * dpr);
      render();
    }
    const ro = new ResizeObserver(() => layout());
    ro.observe(area);

    function arcPath(a: { cx: number; cy: number; r: number; a0: number; a1: number }) {
      g.beginPath();
      if (a.a1 - a.a0 >= 2 * Math.PI - 1e-6) g.arc(a.cx, a.cy, a.r, 0, 2 * Math.PI);
      else g.arc(a.cx, a.cy, a.r, a.a0, a.a1);
    }

    function cross(x: number, y: number, r: number) {
      g.beginPath();
      g.moveTo(x - r, y - r);
      g.lineTo(x + r, y + r);
      g.moveTo(x + r, y - r);
      g.lineTo(x - r, y + r);
      g.stroke();
    }

    function drawLeg(from: Pt, to: Pt, mirror: boolean) {
      const len = distance(from, to);
      const img = images.leg;
      if (!img.complete || !img.naturalWidth) return;
      g.save();
      g.translate(from.x, from.y);
      g.rotate(Math.atan2(to.y - from.y, to.x - from.x) - Math.PI / 2);
      if (mirror) g.scale(-1, 1);
      g.globalAlpha = 0.85;
      g.drawImage(img, -legWidth() / 2, 0, legWidth(), len);
      g.restore();
    }

    function render() {
      const dpr = window.devicePixelRatio || 1;
      g.setTransform(dpr * k(), 0, 0, dpr * k(), (dpr * px) / 2, (dpr * px) / 2);
      const h = viewSize / 2;
      g.fillStyle = background;
      g.fillRect(-h, -h, viewSize, viewSize);
      // Template: the other steps in light gray (or all in black), the current one in black.
      if (templateMode() && showTemplate && level.steps.length) {
        g.lineWidth = 2;
        const drawStep = (i: number, c: string, dash: boolean) => {
          const s = level.steps[i];
          const a = stepArc(s);
          g.strokeStyle = c;
          g.setLineDash(dash ? [6, 6] : []);
          arcPath({ cx: s.centerX, cy: s.centerY, r: s.radius, a0: a.a0, a1: a.full ? a.a0 + 2 * Math.PI : a.a1 });
          g.stroke();
          g.setLineDash([]);
        };
        level.steps.forEach((_, i) => i !== step && drawStep(i, showAll ? "black" : "lightgray", true));
        drawStep(step, "black", true);
        g.strokeStyle = "red";
        g.lineWidth = 2;
        for (const s of level.steps) cross(s.centerX, s.centerY, 3);
      }
      for (const a of [...arcs, ...(live ? [live] : [])]) {
        g.save();
        g.globalAlpha = a.opacity;
        g.strokeStyle = a.color;
        g.lineWidth = a.width;
        g.lineCap = "round";
        if (a.a1 - a.a0 < 0.001) {
          g.beginPath();
          g.arc(a.cx + a.r * Math.cos(a.a0), a.cy + a.r * Math.sin(a.a0), a.width / 2, 0, 2 * Math.PI);
          g.fillStyle = a.color;
          g.fill();
        } else {
          arcPath(a);
          g.stroke();
        }
        g.restore();
      }
      if (!showCompass) return;
      if (showGrid) {
        g.strokeStyle = "rgba(150,150,150,0.5)";
        g.lineWidth = 1 / k();
        g.beginPath();
        for (let v = 0; v <= h; v += gridStep)
          for (const w of v ? [v, -v] : [0]) {
            g.moveTo(w, -h);
            g.lineTo(w, h);
            g.moveTo(-h, w);
            g.lineTo(h, w);
          }
        g.stroke();
      }
      // The current step: where to put the tip, and the circle to draw, in red.
      if (templateMode() && level.steps.length) {
        const s = level.steps[step];
        const a = stepArc(s);
        g.strokeStyle = "red";
        g.lineWidth = 2;
        g.setLineDash([6, 6]);
        arcPath({ cx: s.centerX, cy: s.centerY, r: s.radius, a0: a.a0, a1: a.full ? a.a0 + 2 * Math.PI : a.a1 });
        g.stroke();
        g.setLineDash([]);
        cross(s.centerX, s.centerY, 5);
      }
      // TheCompass: legs, hinge, pen handle and pencil.
      const hg = hinge(tip, pen, legLength());
      drawLeg(hg, tip, false);
      drawLeg(hg, pen, true);
      g.fillStyle = "#000";
      g.fillRect(tip.x - 1 / k(), tip.y - 1 / k(), 2 / k(), 2 / k());
      g.beginPath();
      g.arc(hg.x, hg.y, legWidth() / 2, 0, 2 * Math.PI);
      g.fillStyle = "#536069";
      g.fill();
      g.beginPath();
      g.arc(hg.x, hg.y, (legWidth() * 0.75) / 2, 0, 2 * Math.PI);
      g.fillStyle = "#424e56";
      g.fill();
      g.strokeStyle = "#bfcad9";
      g.lineWidth = (grab?.kind === "turn" ? 3 : 1) / k();
      g.stroke();
      if (grab?.kind !== "draw") {
        g.beginPath();
        g.arc(pen.x, pen.y, dragZone() / 2, 0, 2 * Math.PI);
        g.strokeStyle = "gray";
        g.lineWidth = (grab?.kind === "pen" ? 3 : 1) / k();
        g.stroke();
      }
      g.beginPath();
      g.arc(pen.x, pen.y, penWidth / 2, 0, 2 * Math.PI);
      g.globalAlpha = penOpacity;
      g.fillStyle = color;
      g.fill();
      g.globalAlpha = 1;
      const pc = pencilAt();
      const img = images.pen;
      if (img.complete && img.naturalWidth) {
        g.save();
        g.translate(pc.x, pc.y);
        g.rotate(Math.atan2(pen.y - pc.y, pen.x - pc.x) - Math.PI / 2);
        const w = legWidth() * 0.8;
        g.drawImage(img, -w / 2, -w * 2, w, w * 4);
        g.restore();
      }
    }
    for (const img of Object.values(images)) img.addEventListener("load", render);

    function hitSegment(p: Pt, a: Pt, b: Pt) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
    }

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      if (!showCompass || grab) return;
      const p = toWorld(e);
      const hg = hinge(tip, pen, legLength());
      const w = legWidth();
      let kind: NonNullable<Grab>["kind"] | null = null;
      if (distance(p, pencilAt()) < w * 1.3) kind = e.button === 2 ? "turn" : "draw";
      else if (distance(p, pen) < dragZone() / 2) kind = "pen";
      else if (distance(p, hg) < w * 0.6) kind = "turn";
      else if (hitSegment(p, hg, tip) < w * 0.6) kind = "move";
      else if (hitSegment(p, hg, pen) < w * 0.6) kind = "pen";
      if (!kind) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const start = Math.atan2(pen.y - tip.y, pen.x - tip.x);
      grab = { kind, last: p, id: e.pointerId, offset: { x: tip.x - p.x, y: tip.y - p.y }, start, turned: 0, min: 0, max: 0 };
      if (kind === "draw") live = { cx: tip.x, cy: tip.y, r: distance(tip, pen), a0: start, a1: start, color, width: penWidth, opacity: penOpacity };
      render();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!grab || e.pointerId !== grab.id) return;
      const p = toWorld(e);
      const snapOn = magnetism !== e.ctrlKey;
      if (grab.kind === "move") {
        const d = { x: p.x + grab.offset.x - tip.x, y: p.y + grab.offset.y - tip.y };
        tip = { x: tip.x + d.x, y: tip.y + d.y };
        pen = { x: pen.x + d.x, y: pen.y + d.y };
      } else if (grab.kind === "pen") {
        let q = p;
        if (snapOn && distance(tip, pen) > gridStep - 2) q = snap(q, gridStep);
        pen = penTo(tip, q, legLength());
      } else {
        const d = angleDelta(tip, grab.last, p);
        pen = rotateAround(tip, pen, d);
        if (grab.kind === "draw" && live) {
          const g2 = grab;
          g2.turned += d;
          g2.min = Math.min(g2.min, g2.turned);
          g2.max = Math.max(g2.max, g2.turned);
          live.a0 = g2.start + g2.min;
          live.a1 = Math.min(g2.start + g2.max, live.a0 + 2 * Math.PI);
        }
      }
      grab.last = p;
      render();
    });
    const release = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.id) return;
      if (grab.kind === "move" && magnetism !== e.ctrlKey) {
        const s = snap(tip, gridStep);
        pen = { x: pen.x + s.x - tip.x, y: pen.y + s.y - tip.y };
        tip = s;
      }
      if (grab.kind === "draw" && live) {
        arcs.push(live);
        redo = [];
        saved = false;
      }
      live = null;
      grab = null;
      updateTools();
      render();
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);

    function updateTools() {
      undoTool.disabled = !arcs.length;
      redoTool.disabled = !redo.length;
      const eye = (b: HTMLElement, on: boolean, hide: string, show: string) => {
        (b.firstElementChild as HTMLImageElement).src = ctx.asset(`activities/drawing_wheels/resource/${on ? "visible" : "hidden"}.svg`);
        b.title = ctx.t(on ? hide : show);
      };
      eye(templateTool, showTemplate, "cpHideTemplate", "cpShowTemplate");
      eye(gridTool, showCompass, "cpHideCompass", "cpShowCompass");
      templateTool.style.visibility = templateMode() ? "visible" : "hidden";
      steps.hidden = !templateMode();
      title.textContent = `${ctx.tr(level.title as Record<string, string>)} — ${step + 1}/${level.steps.length}`;
      prev.disabled = step <= 0;
      next.disabled = step >= level.steps.length - 1;
      allSteps.textContent = ctx.t(showAll ? "cpCurrent" : "cpAll");
    }

    function initLevel() {
      closePanel();
      if (templateMode()) {
        level = levels[levelIndex];
        background = "#ffffff";
      } else {
        level = { title: ctx.t("cpFreeTitle"), size: freeSize, gridStep: freeGrid, steps: [] };
        background = newBackground;
      }
      viewSize = level.size;
      gridStep = level.gridStep;
      step = 0;
      arcs = [];
      redo = [];
      saved = true;
      tip = { x: 0, y: 0 };
      pen = { x: -(level.steps[0]?.radius ?? 2 * gridStep), y: 0 };
      updateTools();
      layout();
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
    const slider = (label: string, min: number, max: number, stepV: number, value: number, onInput: (v: number) => void) => {
      const input = el("input", { type: "range", min: String(min), max: String(max), step: String(stepV), value: String(value) });
      const out = el("output", { textContent: String(value) });
      input.addEventListener("input", () => {
        out.textContent = input.value;
        onInput(Number(input.value));
      });
      return el("label", { className: "cp-slider" }, el("span", { textContent: label }), input, out);
    };
    const check = (label: string, value: boolean, onChange: (v: boolean) => void) => {
      const input = el("input", { type: "checkbox" });
      input.checked = value;
      input.addEventListener("change", () => onChange(input.checked));
      return el("label", { className: "cp-check" }, input, el("span", { textContent: label }));
    };
    const swatches = (selected: string, onPick: (c: string) => void, list = PALETTE) => {
      const custom = el("input", { type: "color", value: selected });
      custom.addEventListener("input", () => onPick(custom.value));
      return el(
        "div",
        { className: "cp-swatches" },
        ...list.map((c) => {
          const b = el("button", { type: "button", className: `cp-swatch${c === selected ? " selected" : ""}` });
          b.style.background = c;
          b.addEventListener("click", () => onPick(c));
          return b;
        }),
        custom,
      );
    };

    function compassPanel() {
      const parts: HTMLElement[] = [];
      if (!templateMode())
        parts.push(
          slider(ctx.t("cpCanvasSize"), 600, 2000, 2 * gridStep, viewSize, (v) => {
            freeSize = viewSize = Math.round(v / (2 * gridStep)) * 2 * gridStep;
            render();
          }),
          slider(ctx.t("cpGridSpacing"), 20, 100, 5, gridStep, (v) => {
            freeGrid = gridStep = v;
            render();
          }),
        );
      parts.push(
        check(ctx.t("cpSnap"), magnetism, (v) => (magnetism = v)),
        check(ctx.t("cpShowGrid"), showGrid, (v) => {
          showGrid = v;
          render();
        }),
      );
      openPanel(...parts);
    }

    function penPanel() {
      openPanel(
        el("h3", { textContent: ctx.t("cpColor") }),
        swatches(color, (c) => {
          color = c;
          render();
          penPanel();
        }),
        slider(ctx.t("cpOpacity"), 0.1, 1, 0.1, penOpacity, (v) => {
          penOpacity = v;
          render();
        }),
        slider(ctx.t("cpPenSize").trim(), 2, 100, 1, penWidth, (v) => {
          penWidth = v;
          render();
        }),
      );
    }

    function confirm(yes: () => void) {
      if (saved) {
        yes();
        return;
      }
      const y = el("button", { type: "button", className: "cp-button", textContent: ctx.t("dwYes") });
      const n = el("button", { type: "button", className: "cp-button", textContent: ctx.t("dwNo") });
      y.addEventListener("click", () => {
        closePanel();
        yes();
      });
      n.addEventListener("click", closePanel);
      openPanel(el("p", { textContent: ctx.t("dwErase") }), el("div", { className: "cp-row" }, y, n));
    }

    function download(name: string, url: string) {
      const a = el("a", { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
    }

    function save() {
      download("GCCompass.svg", URL.createObjectURL(new Blob([toSvg(viewSize, background, arcs)], { type: "image/svg+xml" })));
      // The PNG is the image alone, at the canvas size.
      const c = document.createElement("canvas");
      c.width = c.height = viewSize;
      const og = c.getContext("2d")!;
      const img = new Image();
      img.onload = () => {
        og.drawImage(img, 0, 0);
        c.toBlob((b) => b && download("GCCompass.png", URL.createObjectURL(b)));
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSvg(viewSize, background, arcs))}`;
      saved = true;
    }

    function filePanel() {
      const button = (label: string, icon: string, action: () => void) => {
        const b = el("button", { type: "button", className: "cp-button" }, el("img", { src: sketch(icon), alt: "" }), el("span", { textContent: ctx.t(label) }));
        b.addEventListener("click", action);
        return b;
      };
      openPanel(
        button("dwSave", "fileSave.svg", () => {
          closePanel();
          save();
        }),
        button("dwOpen", "fileOpen.svg", () => confirm(() => fileInput.click())),
        button("dwNew", "fileNew.svg", () => {
          closePanel();
          confirm(initLevel);
        }),
        ...(templateMode()
          ? []
          : [
              el("h3", { textContent: ctx.t("dwBackground") }),
              swatches(
                newBackground,
                (c) => {
                  newBackground = c;
                  filePanel();
                },
                ["#ffffff", "#f5f0e1", "#fff4c2", "#d9f2d0", "#d6ecfa", "#f8d7e3", "#e0e0e0", "#373737"],
              ),
            ]),
      );
    }

    fileInput.addEventListener("change", async () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (!f) return;
      const img = fromSvg(await f.text());
      if (!img) return;
      closePanel();
      arcs = img.arcs;
      redo = [];
      background = img.background;
      if (!templateMode()) freeSize = viewSize = img.size;
      saved = true;
      updateTools();
      render();
    });

    const undo = () => {
      if (!arcs.length) return;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      redo.push(arcs.pop()!);
      saved = false;
      updateTools();
      render();
    };
    const redoAction = () => {
      if (!redo.length) return;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      arcs.push(redo.pop()!);
      updateTools();
      render();
    };
    const goStep = (d: number) => {
      step = Math.min(level.steps.length - 1, Math.max(0, step + d));
      updateTools();
      render();
    };
    fileTool.addEventListener("click", filePanel);
    compassTool.addEventListener("click", compassPanel);
    penTool.addEventListener("click", penPanel);
    undoTool.addEventListener("click", undo);
    redoTool.addEventListener("click", redoAction);
    prev.addEventListener("click", () => goStep(-1));
    next.addEventListener("click", () => goStep(1));
    allSteps.addEventListener("click", () => {
      showAll = !showAll;
      updateTools();
      render();
    });
    templateTool.addEventListener("click", () => {
      showTemplate = !showTemplate;
      updateTools();
      render();
    });
    gridTool.addEventListener("click", () => {
      showCompass = !showCompass;
      updateTools();
      render();
    });
    const onCtrl = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "z") undo();
      else if (key === "y") redoAction();
      else if (key === "s") save();
      else if (key === "o") fileInput.click();
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onCtrl);

    return {
      get levelCount() {
        return templateMode() ? levels.length : 1;
      },
      setLevel(i) {
        levelIndex = templateMode() ? i : 0;
        initLevel();
      },
      onSettingsChanged() {
        levelIndex = 0;
        initLevel();
      },
      onKey(e) {
        if (e.key === "Escape" && !panel.hidden) closePanel();
        else if (e.key === "p" || e.key === "P") penPanel();
        else if (e.key === "ArrowLeft" && templateMode()) goStep(-1);
        else if (e.key === "ArrowRight" && templateMode()) goStep(1);
        else if (e.key === "Tab" && templateMode()) templateTool.click();
        else if (e.key === " ") gridTool.click();
        else return false;
        return true;
      },
      destroy() {
        ro.disconnect();
        document.removeEventListener("keydown", onCtrl);
      },
    };
  },
};
