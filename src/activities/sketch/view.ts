// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/sketch/Sketch.qml and its tools: a
// painting program with brushes (round, sketch, fill, air, spray, circles),
// an eraser, geometric shapes, gradients, stamps and text, colour palettes,
// background colours and images, undo/redo, and saving/opening images.
//
// As upstream, each action is drawn on a temporary canvas (shown with the
// tool opacity) and merged into the image when the pointer is released.

import "./sketch.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import {
  BACKGROUND_COLORS,
  BACKGROUND_IMAGES,
  boxFromCentre,
  brushInterval,
  defaultValues,
  hexToHsl,
  History,
  hortoEnd,
  hslToHex,
  lazyPoint,
  midPoint,
  PALETTES,
  PATTERN_COUNT,
  patternTile,
  rgba,
  sprayParticles,
  STAMPS,
  TOOLS,
  type ModeDef,
  type ModeValues,
  type Point,
  type ToolId,
} from "./engine";

type PanelId = "files" | "tools" | "colors";

export const sketchEngine: Engine = {
  settings: () => [{ type: "range", key: "undo", label: "skUndoCount", min: 1, max: 20, default: matchMedia("(pointer: coarse)").matches ? 5 : 10 }],
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/sketch/resource/${f}`);
    const root = ctx.root;
    root.classList.add("sketch");

    // ------------------------------------------------------------ canvas
    const base = el("canvas", { className: "sk-base" });
    const temp = el("canvas", { className: "sk-temp" });
    const cursor = el("div", { className: "sk-cursor" });
    const sheet = el("div", { className: "sk-sheet" }, base, temp, cursor);
    const area = el("div", { className: "sk-area" }, sheet);
    const bctx = base.getContext("2d")!;
    const tctx = temp.getContext("2d")!;
    let W = 0;
    let H = 0;
    let dpr = 1;

    // ------------------------------------------------------------- state
    const history = new History<ImageData>(Number(ctx.settings.undo ?? 10));
    let tool: ToolId = "brush";
    const modeOf: Record<ToolId, number> = { brush: 0, geometry: 0, gradient: 0, stamp: 0, text: 0, eraser: 0 };
    // settings per mode, separately for the eraser (upstream keeps eraserSize etc.)
    const values = new Map<string, ModeValues>();
    const palettes = PALETTES.map((p) => [...p]);
    let paletteIndex = 0;
    let colorIndex = 0;
    let backgroundColor = "#ffffff";
    let newBackgroundColor = "#ffffff";
    let backgroundImage = "";
    let stampIndex = 0;
    let textString = "";
    let saved = true;
    let openPanelId: PanelId | null = null;

    const def = (): ModeDef => TOOLS.find((t) => t.id === tool)!.modes[modeOf[tool]];
    const eraser = () => tool === "eraser";
    const key = () => `${tool === "eraser" ? "e" : "t"}:${def().id}`;
    function vals(): ModeValues {
      if (!values.has(key())) values.set(key(), defaultValues(def(), eraser()));
      return values.get(key())!;
    }
    const selectedColor = () => palettes[paletteIndex][colorIndex];
    const foreground = () => (eraser() ? backgroundColor : selectedColor());

    // ---------------------------------------------------------- toolbar
    const handle = (icon: string, label: string) => {
      const b = el("button", { type: "button", className: "sk-handle" }, el("img", { src: res(icon), alt: "" }));
      b.setAttribute("aria-label", label);
      return b;
    };
    const filesHandle = handle("filesMenu.svg", ctx.t("skSave"));
    const toolIcon = el("img", { alt: "" });
    const modeIcon = el("img", { alt: "" });
    const toolsHandle = el("button", { type: "button", className: "sk-handle double" }, toolIcon, modeIcon);
    toolsHandle.setAttribute("aria-label", ctx.t("skTools"));
    const colorSwatch = el("span", { className: "sk-handle-swatch" });
    const colorsHandle = el("button", { type: "button", className: "sk-handle double" }, el("img", { src: res("palette.svg"), alt: "" }), colorSwatch);
    colorsHandle.setAttribute("aria-label", ctx.t("skPalettes"));
    const undoButton = handle("undo.svg", "Ctrl+Z");
    const redoButton = handle("undo.svg", "Ctrl+Y");
    redoButton.classList.add("mirror");
    const toolbar = el("div", { className: "sk-toolbar" }, filesHandle, toolsHandle, colorsHandle, el("div", { className: "sk-undo" }, undoButton, redoButton));
    const panel = el("div", { className: "sk-panel" });
    panel.hidden = true;
    const fileInput = el("input", { type: "file", accept: "image/*" });
    fileInput.hidden = true;
    root.append(area, toolbar, panel, fileInput);

    function refreshHandles() {
      const t = TOOLS.find((x) => x.id === tool)!;
      toolIcon.src = res(t.icon);
      modeIcon.src = tool === "stamp" ? ctx.asset(STAMPS[stampIndex]) : tool === "text" ? res("textMode.svg") : res(def().icon);
      modeIcon.style.opacity = String(vals().opacity);
      modeIcon.style.transform = `rotate(${def().rotation ? vals().rotation : 0}deg) scaleX(${def().mirror && vals().mirror ? -1 : 1})`;
      colorSwatch.style.background = selectedColor();
      undoButton.disabled = !history.canUndo;
      redoButton.disabled = !history.canRedo;
      cursorRadius();
    }

    // -------------------------------------------------------------- panels
    function closePanel() {
      panel.hidden = true;
      openPanelId = null;
      for (const h of [filesHandle, toolsHandle, colorsHandle]) h.classList.remove("open");
      textField?.blur();
    }
    function showPanel(id: PanelId, ...content: HTMLElement[]) {
      const close = el("button", { type: "button", className: "dialog-close" });
      close.setAttribute("aria-label", ctx.t("close"));
      close.addEventListener("click", closePanel);
      panel.replaceChildren(close, ...content);
      panel.hidden = false;
      openPanelId = id;
      for (const [h, hid] of [
        [filesHandle, "files"],
        [toolsHandle, "tools"],
        [colorsHandle, "colors"],
      ] as const)
        h.classList.toggle("open", hid === id);
    }
    const toggle = (id: PanelId, render: () => void) => () => {
      if (openPanelId === id) closePanel();
      else {
        render();
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      }
    };
    const iconButton = (src: string, label: string, selected: boolean, onClick: () => void, extra = "") => {
      const b = el("button", { type: "button", className: `sk-icon ${extra}${selected ? " selected" : ""}` }, el("img", { src, alt: "" }));
      b.setAttribute("aria-label", label);
      b.addEventListener("click", onClick);
      return b;
    };
    const textButton = (icon: string, label: string, onClick: () => void) => {
      const b = el("button", { type: "button", className: "sk-button" }, ...(icon ? [el("img", { src: res(icon), alt: "" })] : []), el("span", { textContent: label }));
      b.addEventListener("click", onClick);
      return b;
    };
    const slider = (label: string, min: number, max: number, step: number, value: number, onInput: (v: number) => void) => {
      const input = el("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(value) });
      const out = el("output", { textContent: String(value) });
      input.addEventListener("input", () => {
        out.textContent = input.value;
        onInput(Number(input.value));
      });
      return el("label", { className: "sk-slider" }, el("span", { textContent: label }), input, out);
    };

    // files
    function filesPanel() {
      const swatches = el(
        "div",
        { className: "sk-swatches" },
        ...BACKGROUND_COLORS.map((c) => {
          const b = el("button", { type: "button", className: `sk-swatch${c === newBackgroundColor ? " selected" : ""}` });
          b.style.background = c;
          b.setAttribute("aria-label", c);
          b.addEventListener("click", () => {
            newBackgroundColor = c;
            filesPanel();
          });
          return b;
        }),
      );
      const images = el(
        "div",
        { className: "sk-images" },
        iconButton(ctx.asset("core/resource/cancel.svg"), "—", backgroundImage === "", () => {
          backgroundImage = "";
          filesPanel();
        }),
        ...BACKGROUND_IMAGES.map((f) =>
          iconButton(ctx.asset(f), f.split("/")[1], backgroundImage === f, () => {
            backgroundImage = f;
            filesPanel();
          }),
        ),
      );
      showPanel(
        "files",
        textButton("fileSave.svg", ctx.t("skSave"), () => {
          closePanel();
          saveImage();
        }),
        textButton("fileOpen.svg", ctx.t("skOpen"), () => confirm(() => fileInput.click())),
        el("h3", { textContent: ctx.t("skNewSettings") }),
        el("h4", { textContent: ctx.t("skBgColor") }),
        swatches,
        el("h4", { textContent: ctx.t("skBgImage") }),
        images,
        textButton("fileNew.svg", ctx.t("skNew"), () => confirm(() => newImage())),
      );
    }

    // tools
    let textField: HTMLTextAreaElement | null = null;
    function toolsPanel() {
      const tools = el(
        "div",
        { className: "sk-row" },
        ...TOOLS.map((t) =>
          iconButton(res(t.icon), t.id, t.id === tool, () => {
            tool = t.id;
            ctx.sounds.playFile("core/resource/sounds/scroll.wav");
            toolChanged();
            toolsPanel();
          }),
        ),
      );
      const m = def();
      const v = vals();
      const title = { brush: "skDrawing", eraser: "skEraser", geometry: "skGeometry", gradient: "skGradient", stamp: "skStamp", text: "skText" }[tool];
      const content: HTMLElement[] = [el("h3", { textContent: ctx.t("skTools") }), tools, el("h3", { textContent: ctx.t(title) })];
      const modes = TOOLS.find((t) => t.id === tool)!.modes;
      if (modes.length > 1)
        content.push(
          el(
            "div",
            { className: "sk-row" },
            ...modes.map((md, i) =>
              iconButton(res(md.icon), md.id, i === modeOf[tool], () => {
                modeOf[tool] = i;
                toolChanged();
                toolsPanel();
              }),
            ),
          ),
        );
      if (tool === "stamp")
        content.push(
          el(
            "div",
            { className: "sk-stamps" },
            ...STAMPS.map((s, i) =>
              iconButton(ctx.asset(s), s.split("/").pop()!.replace(".svg", ""), i === stampIndex, () => {
                stampIndex = i;
                loadStamp();
                toolsPanel();
              }),
            ),
          ),
        );
      if (tool === "text") {
        textField = el("textarea", { className: "sk-text", rows: 2, value: textString, placeholder: ctx.t("skTypeHere") });
        textField.addEventListener("input", () => (textString = textField!.value));
        content.push(textField);
      }
      const changed = () => refreshHandles();
      content.push(
        slider(ctx.t("skOpacity"), 0.01, 1, 0.01, v.opacity, (x) => {
          v.opacity = x;
          changed();
        }),
      );
      if (m.size)
        content.push(
          slider(ctx.t("skSize"), m.size.min, m.size.max, m.size.step, v.size, (x) => {
            v.size = x;
            changed();
          }),
        );
      if (m.speed) content.push(slider(ctx.t("skSpeed"), 1, 10, 1, v.speed, (x) => (v.speed = x)));
      if (m.density) content.push(slider(ctx.t("skDensity"), 1, 10, 1, v.density, (x) => (v.density = x)));
      if (m.dotsSize) content.push(slider(ctx.t("skDots"), 1, 10, 1, v.dotsSize, (x) => (v.dotsSize = x)));
      if (m.smoothing)
        content.push(
          slider(ctx.t("skSmoothing"), 0, 10, 1, v.smoothing, (x) => {
            v.smoothing = x;
            changed();
          }),
        );
      if (m.pattern) content.push(patternRow(v));
      if (m.radius) content.push(slider(ctx.t(m.radius.label === "corners" ? "skCorners" : "skInner"), 0, m.radius.max, 1, v.radius, (x) => (v.radius = x)));
      if (m.rotation)
        content.push(
          slider(ctx.t("skRotation"), 0, m.rotation.max, m.rotation.step, v.rotation, (x) => {
            v.rotation = x;
            changed();
          }),
        );
      if (m.mirror) {
        const input = el("input", { type: "checkbox", checked: v.mirror });
        input.addEventListener("change", () => {
          v.mirror = input.checked;
          changed();
        });
        content.push(el("label", { className: "sk-check" }, input, el("span", { textContent: ctx.t("skMirror") })));
      }
      content.push(
        textButton("reload.svg", ctx.t("skReset"), () => {
          values.set(key(), defaultValues(def(), eraser()));
          if (tool === "text") textString = "";
          refreshHandles();
          toolsPanel();
        }),
      );
      showPanel("tools", ...content);
    }

    function patternRow(v: ModeValues) {
      return el(
        "div",
        { className: "sk-row sk-patterns" },
        ...Array.from({ length: PATTERN_COUNT }, (_, i) => {
          const c = el("canvas", { width: 32, height: 32 });
          const g = c.getContext("2d")!;
          g.fillStyle = "#fff";
          g.fillRect(0, 0, 32, 32);
          g.fillStyle = makePattern(g, "#373737", i);
          g.fillRect(0, 0, 32, 32);
          const b = el("button", { type: "button", className: `sk-icon${v.pattern === i ? " selected" : ""}` }, c);
          b.setAttribute("aria-label", `pattern ${i}`);
          b.addEventListener("click", () => {
            v.pattern = i;
            toolsPanel();
          });
          return b;
        }),
      );
    }

    // colours
    function colorsPanel() {
      const list = el(
        "div",
        { className: "sk-palettes" },
        ...palettes.map((p, i) => {
          const row = el("button", { type: "button", className: `sk-palette${i === paletteIndex ? " selected" : ""}` }, ...p.map((c) => {
            const s = el("span");
            s.style.background = c;
            return s;
          }));
          row.setAttribute("aria-label", `${ctx.t("skPalettes")} ${i + 1}`);
          row.addEventListener("click", () => {
            paletteIndex = i;
            refreshHandles();
            colorsPanel();
          });
          return row;
        }),
      );
      const slots = el(
        "div",
        { className: "sk-swatches" },
        ...palettes[paletteIndex].map((c, i) => {
          const b = el("button", { type: "button", className: `sk-swatch${i === colorIndex ? " selected" : ""}` });
          b.style.background = c;
          b.setAttribute("aria-label", c);
          b.addEventListener("click", () => {
            colorIndex = i;
            refreshHandles();
            colorsPanel();
          });
          return b;
        }),
      );
      const [h, s, l] = hexToHsl(selectedColor());
      const hsl = { h, s, l };
      const preview = el("span", { className: "sk-preview" });
      preview.style.background = selectedColor();
      const setColor = () => {
        palettes[paletteIndex][colorIndex] = hslToHex(hsl.h, hsl.s, hsl.l);
        preview.style.background = selectedColor();
        (slots.children[colorIndex] as HTMLElement).style.background = selectedColor();
        const row = list.children[paletteIndex] as HTMLElement;
        (row.children[colorIndex] as HTMLElement).style.background = selectedColor();
        refreshHandles();
      };
      const colorSlider = (label: string, k: "h" | "s" | "l", gradient: string) => {
        const sl = slider(label, 0, 1, 0.001, hsl[k], (x) => {
          hsl[k] = x;
          setColor();
        });
        sl.querySelector("output")!.remove();
        (sl.querySelector("input") as HTMLInputElement).style.background = gradient;
        sl.classList.add("sk-color-slider");
        return sl;
      };
      showPanel(
        "colors",
        el("h3", { textContent: ctx.t("skPalettes") }),
        list,
        el("h3", { textContent: ctx.t("skPaletteColors") }),
        slots,
        textButton("reload.svg", ctx.t("skResetPalette"), () => {
          palettes[paletteIndex] = [...PALETTES[paletteIndex]];
          refreshHandles();
          colorsPanel();
        }),
        el("h3", {}, el("span", { textContent: ctx.t("skSelected") }), preview),
        colorSlider(ctx.t("skHue"), "h", "linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red)"),
        colorSlider(ctx.t("skSaturation"), "s", `linear-gradient(to right, ${hslToHex(h, 0, l)}, ${hslToHex(h, 1, l)})`),
        colorSlider(ctx.t("skLightness"), "l", `linear-gradient(to right, #000, ${hslToHex(h, s, 0.5)}, #fff)`),
        textButton("reload.svg", ctx.t("skResetColor"), () => {
          palettes[paletteIndex][colorIndex] = PALETTES[paletteIndex][colorIndex];
          refreshHandles();
          colorsPanel();
        }),
      );
    }

    function confirm(yes: () => void) {
      if (saved) {
        yes();
        return;
      }
      const y = textButton("", ctx.t("skYes"), () => {
        closePanel();
        yes();
      });
      const n = textButton("", ctx.t("skNo"), closePanel);
      showPanel("files", el("p", { textContent: ctx.t("skErase") }), el("div", { className: "sk-row" }, y, n));
    }

    filesHandle.addEventListener("click", toggle("files", filesPanel));
    toolsHandle.addEventListener("click", toggle("tools", toolsPanel));
    colorsHandle.addEventListener("click", toggle("colors", colorsPanel));
    undoButton.addEventListener("click", undo);
    redoButton.addEventListener("click", redo);

    // ------------------------------------------------------------ images
    const imageCache = new Map<string, HTMLImageElement>();
    function loadImage(src: string): Promise<HTMLImageElement> {
      const cached = imageCache.get(src);
      if (cached?.complete) return Promise.resolve(cached);
      return new Promise((resolve, reject) => {
        const img = cached ?? new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        if (!cached) {
          img.src = src;
          imageCache.set(src, img);
        }
      });
    }
    let stampImage: HTMLImageElement | null = null;
    function loadStamp() {
      stampImage = null;
      void loadImage(ctx.asset(STAMPS[stampIndex])).then((img) => (stampImage = img));
      refreshHandles();
    }

    /** Draws an image with Image.PreserveAspectFit in a w × h box. */
    function drawFit(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
      const iw = img.naturalWidth || img.width || w;
      const ih = img.naturalHeight || img.height || h;
      const s = Math.min(w / iw, h / ih);
      g.drawImage(img, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s);
    }

    // ------------------------------------------------------------ canvas
    function setupCanvas() {
      const r = area.getBoundingClientRect();
      W = 2 * Math.floor(r.width / 2);
      H = 2 * Math.floor(r.height / 2);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      for (const c of [base, temp]) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sheet.dataset.size = `${W}x${H}`;
      fitSheet();
    }
    function fitSheet() {
      const r = area.getBoundingClientRect();
      if (!W || !r.width) return;
      const s = Math.min(r.width / W, r.height / H);
      Object.assign(sheet.style, { width: `${W * s}px`, height: `${H * s}px` });
    }

    function snapshot() {
      history.push(bctx.getImageData(0, 0, base.width, base.height));
      refreshHandles();
    }
    function restore(state: ImageData | null) {
      if (!state) return;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      bctx.putImageData(state, 0, 0);
      refreshHandles();
    }
    function undo() {
      if (!busy) restore(history.undo());
    }
    function redo() {
      if (!busy) restore(history.redo());
    }

    /** initLevel / newImage: background colour, then a background or loaded image. */
    async function newImage(file?: HTMLImageElement) {
      backgroundColor = newBackgroundColor;
      history.clear();
      history.max = Number(ctx.settings.undo ?? 10);
      setupCanvas();
      bctx.globalAlpha = 1;
      bctx.globalCompositeOperation = "source-over";
      bctx.fillStyle = backgroundColor;
      bctx.fillRect(0, 0, W, H);
      try {
        if (file) drawFit(bctx, file, 0, 0, W, H);
        else if (backgroundImage) drawFit(bctx, await loadImage(ctx.asset(backgroundImage)), 0, 0, W, H);
      } catch {
        // a missing background leaves the plain colour
      }
      snapshot();
      saved = true;
      toolChanged();
    }

    fileInput.addEventListener("change", () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (!f) return;
      const url = URL.createObjectURL(f);
      void loadImage(url)
        .then((img) => newImage(img))
        .finally(() => URL.revokeObjectURL(url));
    });

    function saveImage() {
      base.toBlob((b) => {
        if (!b) return;
        const a = el("a", { href: URL.createObjectURL(b), download: "GCSketch.png" });
        document.body.append(a);
        a.click();
        a.remove();
        saved = true;
      });
    }

    // ------------------------------------------------------------- tools
    const patternCanvas = new Map<string, HTMLCanvasElement>();
    function makePattern(g: CanvasRenderingContext2D, color: string, index: number) {
      const k = `${color}:${index}`;
      let c = patternCanvas.get(k);
      if (!c) {
        c = document.createElement("canvas");
        c.width = c.height = 8;
        const pg = c.getContext("2d")!;
        pg.fillStyle = color;
        patternTile(index).forEach((row, y) => row.forEach((on, x) => on && pg.fillRect(x, y, 1, 1)));
        patternCanvas.set(k, c);
      }
      return g.createPattern(c, "repeat")!;
    }

    function cursorRadius() {
      const m = def();
      const v = vals();
      let r = 0;
      if (tool === "brush" || tool === "eraser") {
        if (m.id === "sprayBrush") r = v.size;
        else r = Math.max(m.smoothing ? v.smoothing * 5 : 0, v.size / 2);
      }
      cursor.style.setProperty("--r", `${r}px`);
      cursor.hidden = r <= 0;
    }

    function toolChanged() {
      if (tool === "stamp" && !stampImage) loadStamp();
      refreshHandles();
    }

    let busy = false;
    let pointerId = -1;
    let pointer: Point = { x: 0, y: 0 };
    let start: Point = { x: 0, y: 0 };
    let current: Point = { x: 0, y: 0 };
    let last: Point = { x: 0, y: 0 };
    let mid: Point = { x: 0, y: 0 };
    let connected: Point[] = [];
    let timer = 0;

    function toCanvas(e: PointerEvent): Point {
      const r = sheet.getBoundingClientRect();
      return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
    }

    function brushStyle() {
      const v = vals();
      const fg = foreground();
      tctx.lineCap = tctx.lineJoin = "round";
      tctx.globalAlpha = 1;
      tctx.lineWidth = v.size;
      const style = def().pattern && v.pattern > 0 ? makePattern(tctx, fg, v.pattern) : fg;
      tctx.strokeStyle = tctx.fillStyle = style;
    }

    function brushStart() {
      const m = def();
      const v = vals();
      temp.style.opacity = String(v.opacity);
      current = last = mid = pointer;
      brushStyle();
      switch (m.id) {
        case "roundBrush":
        case "fillBrush":
        case "sketchBrush":
          tctx.beginPath();
          tctx.arc(current.x, current.y, v.size / 2, 0, Math.PI * 2);
          tctx.fill();
          tctx.beginPath();
          tctx.moveTo(current.x, current.y);
          if (m.id === "sketchBrush") {
            tctx.globalAlpha = v.density * 0.05;
            connected = [pointer];
          }
          break;
        case "airBrush":
          current = { x: NaN, y: NaN };
          airBrush();
          break;
        case "sprayBrush":
          spray();
          break;
        case "circlesBrush":
          tctx.lineWidth = 1.5;
          tctx.strokeStyle = "#ffffff";
          tctx.globalAlpha = v.opacity;
          break;
      }
      timer = window.setInterval(brushProcess, brushInterval(m, v));
    }

    function brushProcess() {
      const m = def();
      const v = vals();
      if (m.id === "roundBrush" || m.id === "fillBrush") {
        const p = lazyPoint(pointer, v.smoothing > 0 ? mid : current, v.smoothing * 5);
        if (!p) return;
        last = current;
        current = p;
        mid = midPoint(last, current);
        tctx.clearRect(0, 0, W, H);
        tctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y);
        tctx.stroke();
      } else if (m.id === "sketchBrush") {
        const p = pointer;
        const prev = connected[connected.length - 1];
        if (prev && prev.x === p.x && prev.y === p.y) return;
        connected.push(p);
        if (!prev) return;
        tctx.beginPath();
        tctx.moveTo(prev.x, prev.y);
        tctx.lineTo(p.x, p.y);
        tctx.stroke();
        // Harmony's sketchy lines toward the nearby earlier points
        for (const q of connected) {
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = dx * dx + dy * dy;
          if (d < 4000 && Math.random() > d / 2000) {
            tctx.beginPath();
            tctx.moveTo(p.x + dx * 0.3, p.y + dy * 0.3);
            tctx.lineTo(q.x - dx * 0.3, q.y - dy * 0.3);
            tctx.stroke();
          }
        }
      } else if (m.id === "airBrush") airBrush();
      else if (m.id === "sprayBrush") spray();
      else if (m.id === "circlesBrush") {
        tctx.beginPath();
        tctx.arc(pointer.x, pointer.y, v.size / 2, 0, Math.PI * 2);
        tctx.fillStyle = foreground();
        tctx.fill();
        tctx.stroke();
      }
    }

    function airBrush() {
      if (pointer.x === current.x && pointer.y === current.y) return;
      current = pointer;
      const v = vals();
      const r = v.size / 2;
      const g = tctx.createRadialGradient(current.x, current.y, 1, current.x, current.y, r);
      g.addColorStop(0, rgba(foreground(), v.density * 0.1));
      g.addColorStop(1, rgba(foreground(), 0));
      tctx.fillStyle = g;
      tctx.fillRect(current.x - r, current.y - r, v.size, v.size);
    }

    function spray() {
      const v = vals();
      const radius = v.size;
      tctx.fillStyle = foreground();
      const n = sprayParticles(v.size, v.density);
      tctx.beginPath();
      for (let i = 0; i < n; i++) {
        const ox = Math.floor(Math.random() * (2 * radius + 1)) - radius;
        const oy = Math.floor(Math.random() * (2 * radius + 1)) - radius;
        if (ox * ox + oy * oy > radius * radius) continue;
        if (v.dotsSize > 1) tctx.roundRect(pointer.x + ox, pointer.y + oy, v.dotsSize, v.dotsSize, v.dotsSize / 2);
        else tctx.rect(pointer.x + ox, pointer.y + oy, 1, 1);
      }
      tctx.fill();
    }

    function brushStop() {
      const m = def();
      if (m.id === "fillBrush") {
        tctx.fill();
        if (vals().pattern > 0) tctx.stroke();
      }
    }

    /** Geometry, gradients, stamps and text: redrawn on every move. */
    function shapeDraw(final: boolean) {
      const m = def();
      const v = vals();
      tctx.clearRect(0, 0, W, H);
      tctx.save();
      tctx.globalAlpha = 1;
      const fg = selectedColor();
      if (tool === "geometry") {
        tctx.fillStyle = tctx.strokeStyle = fg;
        if (m.id === "freeLine" || m.id === "hortoLine") {
          const end = m.id === "hortoLine" ? hortoEnd(start, pointer) : pointer;
          tctx.lineCap = "round";
          tctx.lineWidth = v.size;
          tctx.beginPath();
          tctx.moveTo(start.x, start.y);
          tctx.lineTo(end.x, end.y);
          tctx.stroke();
        } else {
          const b = boxFromCentre(start, pointer, m.id === "square" || m.id === "circle");
          tctx.translate(start.x, start.y);
          tctx.rotate((v.rotation * Math.PI) / 180);
          tctx.beginPath();
          if (m.id === "oval") tctx.ellipse(0, 0, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
          else if (m.id === "circle") tctx.arc(0, 0, b.w / 2, 0, Math.PI * 2);
          else tctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, Math.min(v.radius, b.w / 2, b.h / 2));
          tctx.fill();
        }
      } else if (tool === "gradient") {
        const c1 = rgba(fg, 1);
        const c2 = rgba(fg, 0);
        let g: CanvasGradient;
        if (m.id === "linear") {
          g = tctx.createLinearGradient(start.x, start.y, pointer.x, pointer.y);
          g.addColorStop(0, c1);
          g.addColorStop(1, c2);
        } else {
          const outer = Math.max(Math.hypot(pointer.x - start.x, pointer.y - start.y), v.radius + 0.5);
          g = tctx.createRadialGradient(start.x, start.y, v.radius, start.x, start.y, outer);
          const inverted = m.id === "invertedRadial";
          g.addColorStop(0, inverted ? c2 : c1);
          g.addColorStop(1, inverted ? c1 : c2);
        }
        if (start.x !== pointer.x || start.y !== pointer.y) {
          tctx.fillStyle = g;
          tctx.fillRect(0, 0, W, H);
        }
        if (!final) {
          tctx.strokeStyle = "rgba(128, 128, 128, 0.5)";
          tctx.lineWidth = 2;
          tctx.beginPath();
          tctx.moveTo(start.x, start.y);
          tctx.lineTo(pointer.x, pointer.y);
          tctx.stroke();
        }
      } else if (tool === "stamp" && stampImage) {
        tctx.translate(pointer.x, pointer.y);
        tctx.rotate((v.rotation * Math.PI) / 180);
        if (v.mirror) tctx.scale(-1, 1);
        drawFit(tctx, stampImage, -v.size / 2, -v.size / 2, v.size, v.size);
      } else if (tool === "text" && textString) {
        tctx.translate(pointer.x, pointer.y);
        tctx.rotate((v.rotation * Math.PI) / 180);
        tctx.fillStyle = fg;
        tctx.textAlign = "center";
        tctx.textBaseline = "middle";
        const size = v.size * 1.333;
        tctx.font = `${size}px ${getComputedStyle(root).fontFamily}`;
        const lines = textString.split("\n");
        lines.forEach((line, i) => tctx.fillText(line, 0, (i - (lines.length - 1) / 2) * size * 1.2));
      }
      tctx.restore();
    }

    function commit() {
      bctx.save();
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.globalAlpha = Number(temp.style.opacity || 1);
      bctx.drawImage(temp, 0, 0);
      bctx.restore();
      tctx.clearRect(0, 0, W, H);
      temp.style.opacity = "1";
      snapshot();
    }

    sheet.addEventListener("pointerdown", (e) => {
      if (busy || openPanelId || e.button > 0) return;
      e.preventDefault();
      busy = true;
      pointerId = e.pointerId;
      sheet.setPointerCapture(e.pointerId);
      saved = false;
      pointer = start = toCanvas(e);
      if (tool === "brush" || tool === "eraser") brushStart();
      else {
        const v = vals();
        // stamps and text are previewed at half opacity while moved
        temp.style.opacity = tool === "stamp" || tool === "text" ? "0.5" : String(v.opacity);
        shapeDraw(false);
      }
    });
    sheet.addEventListener("pointermove", (e) => {
      const p = toCanvas(e);
      const r = sheet.getBoundingClientRect();
      cursor.style.transform = `translate(${(p.x * r.width) / W}px, ${(p.y * r.height) / H}px)`;
      if (!busy || e.pointerId !== pointerId) return;
      pointer = p;
      if (tool !== "brush" && tool !== "eraser") shapeDraw(false);
    });
    const end = (e: PointerEvent) => {
      if (!busy || e.pointerId !== pointerId) return;
      busy = false;
      clearInterval(timer);
      if (tool === "brush" || tool === "eraser") {
        brushProcess();
        brushStop();
      } else {
        if (tool === "stamp" || tool === "text") temp.style.opacity = String(vals().opacity);
        shapeDraw(true);
      }
      commit();
    };
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
    sheet.addEventListener("pointerenter", () => sheet.classList.add("hover"));
    sheet.addEventListener("pointerleave", () => sheet.classList.remove("hover"));

    // Ctrl shortcuts: the shell leaves keys with Ctrl to the page
    const keydown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select") || document.querySelector(".dialog")) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === "z") undo();
        else if (k === "y") redo();
        else if (k === "n") confirm(() => newImage());
        else if (k === "s") saveImage();
        else if (k === "o") confirm(() => fileInput.click());
        else return;
        e.preventDefault();
      } else if (k === "delete" || k === "backspace") {
        confirm(() => newImage());
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", keydown);

    let size = "";
    const ro = new ResizeObserver(() => {
      const r = area.getBoundingClientRect();
      const k = `${Math.round(r.width)}x${Math.round(r.height)}`;
      if (k === size || !r.width) return;
      const first = !size;
      size = k;
      if (first) void newImage();
      else fitSheet();
    });
    ro.observe(area);

    loadStamp();
    refreshHandles();

    return {
      levelCount: 1,
      setLevel() {},
      onSettingsChanged() {
        history.max = Number(ctx.settings.undo ?? 10);
      },
      destroy() {
        clearInterval(timer);
        ro.disconnect();
        window.removeEventListener("keydown", keydown);
      },
    };
  },
};
