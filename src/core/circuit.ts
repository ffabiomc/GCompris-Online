// SPDX-License-Identifier: GPL-3.0-or-later
// The circuit editor shared by digital_electricity and analog_electricity
// (upstream's DigitalElectricity.qml / AnalogElectricity.qml, ListWidget,
// DragListItem, ElectricalComponent, TerminalPoint and Wire): a toolbar of
// parts to drag onto a play area that pans and zooms, terminals joined by
// tapping one then another, a delete tool, rotation by quarter turns, an
// information panel with an optional truth table, and the OK button of the
// tutorial levels. What the parts do is left to each activity.

import "./circuit.css";
import { el } from "./core";
import type { ActivityContext, Translated } from "./types";

export interface TerminalDef {
  /** position in the painted picture, 0 … 1 */
  x: number;
  y: number;
  type: "In" | "Out" | "Any";
}

export interface PartDef {
  /** upstream's component QML file, e.g. "AndGate.qml" */
  source: string;
  image: string;
  width: number;
  height: number;
  tooltip: Translated | string;
  terminalSize: number;
  terminals: TerminalDef[];
}

export interface Part {
  id: number;
  def: PartDef;
  /** position, as fractions of the play area's width and height at the default zoom */
  x: number;
  y: number;
  angle: number;
  destructible: boolean;
  /** state of the activity's own (switch on, counter value, …) */
  state: Record<string, unknown>;
  el: HTMLElement;
  img: HTMLImageElement;
  overlays: HTMLElement;
  terminals: HTMLElement[];
}

export interface Wire {
  id: number;
  a: { part: Part; t: number };
  b: { part: Part; t: number };
  destructible: boolean;
  el: SVGLineElement;
  hit: SVGLineElement;
}

export interface InfoContent {
  text: string;
  image?: string;
  table?: string[][];
  inputs?: number;
  outputs?: number;
}

export interface CircuitOptions {
  ctx: ActivityContext;
  root: HTMLElement;
  /** the activity's resource folder, e.g. "activities/digital_electricity/resource/" */
  base: string;
  /** where the tool icons are (digital_electricity's resource folder) */
  toolBase: string;
  background: string;
  toolbarTexture: string;
  /** May these two terminals be joined? */
  canConnect(a: { part: Part; t: number }, b: { part: Part; t: number }, wires: Wire[]): boolean;
  /** The circuit changed: recompute and repaint (images, wire colours …). */
  onChange(): void;
  /** A click on a part (not in delete mode); `target` is the element hit. */
  onPartClick?(part: Part, e: PointerEvent): void;
  info(part: Part): InfoContent;
  /** colour of a new wire (analog), or of a wire after each change */
  wireColor?(wire: Wire): string;
  onOk?(): void;
}

const DEFAULT_ZOOM = 0.25;
const MIN_ZOOM = 0.125;
const MAX_ZOOM = 0.375;
const ZOOM_STEP = 0.0625;
const SVG = "http://www.w3.org/2000/svg";

const aspects = new Map<string, number>();
function aspect(src: string): number | undefined {
  return aspects.get(src);
}

export function createCircuit(o: CircuitOptions) {
  const { ctx, root } = o;
  const url = (f: string) => ctx.asset(`${o.base}${f}`);
  const tool = (f: string) => ctx.asset(`${o.toolBase}${f}`);
  const tr = (t: Translated | string) => (typeof t === "string" ? t : ctx.tr(t));
  root.classList.add("circuit");
  root.style.backgroundImage = `url("${ctx.asset(o.background)}")`;

  // ---------------------------------------------------------------- toolbar
  const pieces = el("div", { className: "ck-pieces" });
  const toolButton = (img: string, label: string, cls = "") => {
    const b = el("button", { type: "button", className: `ck-tool ${cls}` }, el("img", { src: tool(img), alt: "" }));
    b.setAttribute("aria-label", label);
    b.title = label;
    return b;
  };
  const delBtn = toolButton("deleteOn.svg", "✕", "toggle");
  const infoBtn = toolButton("info.svg", "i");
  const rotLeftBtn = toolButton("rotate.svg", "⟲", "mirror");
  const rotRightBtn = toolButton("rotate.svg", "⟳");
  const zoomInBtn = toolButton("zoomIn.svg", "+");
  const zoomOutBtn = toolButton("zoomOut.svg", "−");
  const tools = el("div", { className: "ck-tools" }, delBtn, infoBtn, rotLeftBtn, rotRightBtn, zoomInBtn, zoomOutBtn);
  const toolbar = el("div", { className: "ck-toolbar" }, tools, pieces);
  toolbar.style.backgroundImage = `url("${ctx.asset(o.toolbarTexture)}")`;

  // -------------------------------------------------------------- play area
  const svg = document.createElementNS(SVG, "svg");
  svg.classList.add("ck-wires");
  const world = el("div", { className: "ck-world" });
  world.append(svg);
  const area = el("div", { className: "ck-area" }, world);
  const tooltip = el("div", { className: "ck-tooltip" });
  tooltip.hidden = true;
  const infoText = el("div", { className: "ck-info-text" });
  const infoImage = el("img", { className: "ck-info-image", alt: "" });
  const infoTable = el("div", { className: "ck-info-table" });
  const infoPanel = el("div", { className: "ck-info" }, infoText, infoImage, infoTable);
  infoPanel.hidden = true;
  infoPanel.addEventListener("click", () => (infoPanel.hidden = true));
  const ok = el("button", { type: "button", className: "ck-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
  ok.setAttribute("aria-label", "OK");
  ok.hidden = true;
  ok.addEventListener("click", () => o.onOk?.());
  area.append(infoPanel);
  root.append(area, toolbar, tooltip, ok);

  let parts: Part[] = [];
  let wires: Wire[] = [];
  let nextId = 1;
  let zoom = DEFAULT_ZOOM;
  let pan = { x: 0, y: 0 };
  let W = 1;
  let H = 1;
  let selected: Part | null = null;
  let selectedTerminal: { part: Part; t: number } | null = null;
  let deleteMode = false;
  let palette: PartDef[] = [];
  let tooltipTimer = 0;

  const k = () => zoom / DEFAULT_ZOOM;

  // ------------------------------------------------------------- geometry
  /** The picture's painted rectangle inside the part's box (aspect fit). */
  function painted(p: Part) {
    const bw = p.def.width * W;
    const bh = p.def.height * H;
    const a = aspect(p.img.src) ?? aspect(url(p.def.image)) ?? bw / bh;
    const pw = Math.min(bw, bh * a);
    const ph = pw / a;
    return { bw, bh, pw, ph, ox: (bw - pw) / 2, oy: (bh - ph) / 2 };
  }

  /** A terminal's centre in world coordinates (default zoom), rotation included. */
  function terminalCenter(p: Part, t: number) {
    const g = painted(p);
    const d = p.def.terminals[t];
    const lx = g.ox + d.x * g.pw - g.bw / 2;
    const ly = g.oy + d.y * g.ph - g.bh / 2;
    const r = (p.angle * Math.PI) / 180;
    return {
      x: p.x * W + g.bw / 2 + lx * Math.cos(r) - ly * Math.sin(r),
      y: p.y * H + g.bh / 2 + lx * Math.sin(r) + ly * Math.cos(r),
    };
  }

  function placePart(p: Part) {
    const g = painted(p);
    Object.assign(p.el.style, { left: `${p.x * W}px`, top: `${p.y * H}px`, width: `${g.bw}px`, height: `${g.bh}px`, rotate: `${p.angle}deg` });
    const size = p.def.terminalSize * g.ph;
    p.def.terminals.forEach((d, i) => {
      Object.assign(p.terminals[i].style, {
        left: `${g.ox + d.x * g.pw - size / 2}px`,
        top: `${g.oy + d.y * g.ph - size / 2}px`,
        width: `${size}px`,
        height: `${size}px`,
      });
    });
  }

  function placeWire(w: Wire) {
    const a = terminalCenter(w.a.part, w.a.t);
    const b = terminalCenter(w.b.part, w.b.t);
    for (const l of [w.el, w.hit]) {
      l.setAttribute("x1", String(a.x));
      l.setAttribute("y1", String(a.y));
      l.setAttribute("x2", String(b.x));
      l.setAttribute("y2", String(b.y));
    }
  }

  function applyView() {
    world.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${k()})`;
    zoomInBtn.disabled = zoom >= MAX_ZOOM;
    zoomOutBtn.disabled = zoom <= MIN_ZOOM;
  }

  function layout() {
    W = area.clientWidth || 1;
    H = area.clientHeight || 1;
    Object.assign(world.style, { width: `${W * 4}px`, height: `${H * 4}px` });
    svg.setAttribute("width", String(W * 4));
    svg.setAttribute("height", String(H * 4));
    for (const p of parts) placePart(p);
    for (const w of wires) placeWire(w);
    clampPan();
    applyView();
  }

  function clampPan() {
    const kk = k();
    pan.x = Math.min(0, Math.max(-(W * 4 * kk - W * 0.5), pan.x));
    pan.y = Math.min(0, Math.max(-(H * 4 * kk - H * 0.5), pan.y));
  }

  // ---------------------------------------------------------------- parts
  function addPart(def: PartDef, x: number, y: number, destructible: boolean): Part {
    const img = el("img", { className: "ck-part-img", src: url(def.image), alt: "" });
    const overlays = el("div", { className: "ck-overlays" });
    const terminals = def.terminals.map((_, t) => {
      const e = el("img", { className: "ck-terminal", src: tool("tPoint.svg"), alt: "" });
      e.dataset.t = String(t);
      return e;
    });
    const partEl = el("div", { className: "ck-part" }, img, overlays, ...terminals);
    const p: Part = { id: nextId++, def, x, y, angle: 0, destructible, state: {}, el: partEl, img, overlays, terminals };
    partEl.dataset.id = String(p.id);
    partEl.dataset.source = def.source;
    terminals.forEach((e, t) =>
      e.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        terminalTapped(p, t);
      }),
    );
    partEl.addEventListener("pointerdown", (ev) => partDown(ev, p));
    if (!aspects.has(img.src))
      img.addEventListener(
        "load",
        () => {
          if (img.naturalWidth && img.naturalHeight) aspects.set(img.src, img.naturalWidth / img.naturalHeight);
          layout();
        },
        { once: true },
      );
    world.append(partEl);
    parts.push(p);
    placePart(p);
    return p;
  }

  function removePart(p: Part) {
    for (const w of wires.filter((w) => w.a.part === p || w.b.part === p)) removeWire(w, false);
    p.el.remove();
    parts = parts.filter((x) => x !== p);
    if (selected === p) deselect();
    o.onChange();
  }

  function connect(a: { part: Part; t: number }, b: { part: Part; t: number }, destructible: boolean): Wire {
    const line = document.createElementNS(SVG, "line");
    line.classList.add("ck-wire");
    const hit = document.createElementNS(SVG, "line");
    hit.classList.add("ck-wire-hit");
    const w: Wire = { id: nextId++, a, b, destructible, el: line, hit };
    hit.addEventListener("pointerdown", (e) => {
      if (deleteMode && w.destructible) {
        e.stopPropagation();
        removeWire(w);
      }
    });
    svg.append(line, hit);
    wires.push(w);
    if (o.wireColor) line.style.stroke = o.wireColor(w);
    placeWire(w);
    return w;
  }

  function removeWire(w: Wire, notify = true) {
    w.el.remove();
    w.hit.remove();
    wires = wires.filter((x) => x !== w);
    if (notify) o.onChange();
  }

  // ------------------------------------------------------------ selection
  function showTooltip(text: string) {
    clearTimeout(tooltipTimer);
    tooltip.textContent = text;
    tooltip.hidden = !text;
  }

  function deselect() {
    selected?.el.classList.remove("selected");
    selected = null;
    selectedTerminal = null;
    for (const t of world.querySelectorAll(".ck-terminal.selected")) t.classList.remove("selected");
    infoBtn.disabled = rotLeftBtn.disabled = rotRightBtn.disabled = true;
  }

  function select(p: Part) {
    deselect();
    selected = p;
    p.el.classList.add("selected");
    infoBtn.disabled = rotLeftBtn.disabled = rotRightBtn.disabled = false;
  }

  function setDelete(on: boolean) {
    deleteMode = on;
    delBtn.classList.toggle("on", on);
    root.classList.toggle("ck-deleting", on);
  }

  function terminalTapped(p: Part, t: number) {
    if (deleteMode) setDelete(false);
    const here = { part: p, t };
    const term = p.terminals[t];
    if (!selectedTerminal || (selectedTerminal.part === p && selectedTerminal.t === t)) {
      deselect();
      selectedTerminal = here;
      term.classList.add("selected");
      return;
    }
    const first = selectedTerminal;
    if (first.part !== p && o.canConnect(first, here, wires)) {
      connect(first, here, true);
      deselect();
      o.onChange();
      return;
    }
    deselect();
    selectedTerminal = here;
    term.classList.add("selected");
  }

  // ------------------------------------------------------------- dragging
  let drag: { id: number; part: Part; sx: number; sy: number; px: number; py: number; moved: boolean } | null = null;
  function partDown(e: PointerEvent, p: Part) {
    if (e.button > 0) return;
    e.stopPropagation();
    e.preventDefault();
    select(p);
    showTooltip(tr(p.def.tooltip));
    drag = { id: e.pointerId, part: p, sx: e.clientX, sy: e.clientY, px: p.x, py: p.y, moved: false };
    p.el.setPointerCapture(e.pointerId);
  }

  // panning and pinching on the empty play area
  const pointers = new Map<number, { x: number; y: number }>();
  let panStart: { x: number; y: number; px: number; py: number; moved: boolean } | null = null;
  let pinchDist = 0;
  area.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || (e.target as HTMLElement).closest(".ck-info")) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) panStart = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
    else {
      panStart = null;
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  const onMove = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      const dx = (e.clientX - drag.sx) / k();
      const dy = (e.clientY - drag.sy) / k();
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      const p = drag.part;
      p.x = Math.max(0, Math.min(4 - p.def.width, drag.px + dx / W));
      p.y = Math.max(0, Math.min(4 - p.def.height, drag.py + dy / H));
      placePart(p);
      for (const w of wires) if (w.a.part === p || w.b.part === p) placeWire(w);
      return;
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist && Math.abs(d - pinchDist) > 40) {
        setZoom(d > pinchDist ? 1 : -1);
        pinchDist = d;
      }
      return;
    }
    if (panStart) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      if (Math.hypot(dx, dy) > 4) panStart.moved = true;
      pan = { x: panStart.px + dx, y: panStart.py + dy };
      clampPan();
      applyView();
    }
  };
  const onUp = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      const d = drag;
      drag = null;
      showTooltip("");
      if (!d.moved) {
        if (deleteMode) {
          if (d.part.destructible) removePart(d.part);
          else deselect();
        } else o.onPartClick?.(d.part, e);
      }
      return;
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (panStart && !panStart.moved && pointers.size === 0) {
      setDelete(false);
      deselect();
      infoPanel.hidden = true;
    }
    if (pointers.size === 0) panStart = null;
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  area.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 2) setZoom(e.deltaY < 0 ? 1 : -1);
    },
    { passive: false },
  );

  // ------------------------------------------------------------- palette
  let ghost: { id: number; el: HTMLElement; def: PartDef } | null = null;
  function renderPalette() {
    pieces.replaceChildren(
      ...palette.map((def) => {
        const b = el("button", { type: "button", className: "ck-piece" }, el("img", { src: url(def.image), alt: "" }));
        b.setAttribute("aria-label", tr(def.tooltip));
        b.title = tr(def.tooltip);
        b.dataset.source = def.source;
        b.addEventListener("pointerdown", (e) => {
          if (e.button > 0) return;
          e.preventDefault();
          setDelete(false);
          showTooltip(tr(def.tooltip));
          const g = el("img", { className: "ck-ghost", src: url(def.image), alt: "" });
          g.style.width = `${def.width * W * k()}px`;
          g.style.height = `${def.height * H * k()}px`;
          document.body.append(g);
          ghost = { id: e.pointerId, el: g, def };
          moveGhost(e);
        });
        return b;
      }),
    );
  }
  function moveGhost(e: PointerEvent) {
    if (!ghost) return;
    ghost.el.style.transform = `translate(${e.clientX - ghost.el.offsetWidth / 2}px, ${e.clientY - ghost.el.offsetHeight / 2}px)`;
  }
  const ghostMove = (e: PointerEvent) => {
    if (ghost && e.pointerId === ghost.id) moveGhost(e);
  };
  const ghostUp = (e: PointerEvent) => {
    if (!ghost || e.pointerId !== ghost.id) return;
    const g = ghost;
    ghost = null;
    g.el.remove();
    showTooltip("");
    const r = area.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    // the drop point, in world coordinates at the default zoom, as the part's centre
    const wx = (e.clientX - r.left - pan.x) / k();
    const wy = (e.clientY - r.top - pan.y) / k();
    const p = addPart(g.def, Math.max(0, wx / W - g.def.width / 2), Math.max(0, wy / H - g.def.height / 2), true);
    select(p);
    o.onChange();
  };
  window.addEventListener("pointermove", ghostMove);
  window.addEventListener("pointerup", ghostUp);
  window.addEventListener("pointercancel", ghostUp);

  // --------------------------------------------------------------- tools
  function setZoom(dir: number) {
    const before = k();
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + dir * ZOOM_STEP));
    // keep the centre of the view in place
    const cx = (W / 2 - pan.x) / before;
    const cy = (H / 2 - pan.y) / before;
    pan = { x: W / 2 - cx * k(), y: H / 2 - cy * k() };
    clampPan();
    applyView();
  }
  delBtn.addEventListener("click", () => {
    deselect();
    setDelete(!deleteMode);
  });
  zoomInBtn.addEventListener("click", () => setZoom(1));
  zoomOutBtn.addEventListener("click", () => setZoom(-1));
  const rotate = (dir: number) => {
    if (!selected) return;
    selected.angle = (selected.angle + dir * 90) % 360;
    placePart(selected);
    for (const w of wires) if (w.a.part === selected || w.b.part === selected) placeWire(w);
  };
  rotLeftBtn.addEventListener("click", () => rotate(-1));
  rotRightBtn.addEventListener("click", () => rotate(1));
  function showInfo(c: InfoContent) {
    infoText.textContent = c.text;
    infoImage.hidden = !c.image;
    if (c.image) infoImage.src = url(c.image);
    infoTable.replaceChildren();
    if (c.table?.length) {
      const ins = c.inputs ?? 1;
      const cols = c.table[0].length;
      infoTable.style.gridTemplateColumns = `repeat(${cols}, minmax(2.2em, auto))`;
      const head = (txt: string, span: number, cls: string) => {
        const e = el("span", { className: `ck-th ${cls}`, textContent: txt });
        e.style.gridColumn = `span ${span}`;
        return e;
      };
      infoTable.append(head(ctx.t("ckInput"), ins, "in"), head(ctx.t("ckOutput"), cols - ins, "out"));
      for (const row of c.table) row.forEach((v, i) => infoTable.append(el("span", { className: `ck-td ${i < ins ? "in" : "out"}`, textContent: v })));
    }
    infoPanel.hidden = false;
  }
  infoBtn.addEventListener("click", () => {
    if (!selected) return;
    const c = o.info(selected);
    deselect();
    showInfo(c);
  });

  const ro = new ResizeObserver(layout);
  ro.observe(area);
  deselect();

  return {
    get parts() {
      return parts;
    },
    get wires() {
      return wires;
    },
    url,
    painted,
    showInfo,
    hideInfo() {
      infoPanel.hidden = true;
    },
    addPart,
    connect,
    placePart,
    placeWire,
    terminalCenter,
    /** Empties the board and sets the palette. */
    reset(newPalette: PartDef[]) {
      for (const w of wires) {
        w.el.remove();
        w.hit.remove();
      }
      for (const p of parts) p.el.remove();
      parts = [];
      wires = [];
      palette = newPalette;
      zoom = DEFAULT_ZOOM;
      pan = { x: 0, y: 0 };
      setDelete(false);
      deselect();
      infoPanel.hidden = true;
      renderPalette();
      layout();
    },
    setOk(visible: boolean) {
      ok.hidden = !visible;
    },
    zoom: setZoom,
    panBy(dx: number, dy: number) {
      pan = { x: pan.x + dx, y: pan.y + dy };
      clampPan();
      applyView();
    },
    destroy() {
      ro.disconnect();
      ghost?.el.remove();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointermove", ghostMove);
      window.removeEventListener("pointerup", ghostUp);
      window.removeEventListener("pointercancel", ghostUp);
    },
  };
}

export type Circuit = ReturnType<typeof createCircuit>;
