// SPDX-License-Identifier: GPL-3.0-or-later
// Data and pure logic of upstream src/activities/sketch: the tools and their
// modes with the default settings (BrushTool.qml, GeometryTool.qml,
// GradientTool.qml, StampTool.qml, TextTool.qml), the palettes
// (PaletteSelector.qml), Qt's brush patterns, the brush smoothing (adapted
// upstream from lazybrush), colour conversions and the undo history.

export type ToolId = "brush" | "geometry" | "gradient" | "stamp" | "text" | "eraser";

export interface Range {
  min: number;
  max: number;
  step: number;
}

/** A mode with its settings; a setting left out has no slider. */
export interface ModeDef {
  id: string;
  icon: string;
  opacity: number;
  eraserOpacity?: number;
  size?: Range & { default: number; eraser?: number };
  speed?: { default: number; eraser?: number };
  density?: { default: number; eraser?: number };
  dotsSize?: { default: number; eraser?: number };
  smoothing?: { default: number; eraser?: number };
  pattern?: { default: number };
  radius?: { max: number; label: "corners" | "inner" };
  rotation?: { max: number; step: number };
  mirror?: boolean;
}

const brush = (id: string, def: Omit<ModeDef, "id" | "icon" | "opacity"> & { opacity?: number }): ModeDef => ({
  id,
  icon: `${id}.svg`,
  opacity: 0.5,
  eraserOpacity: 1,
  ...def,
});

/** BrushToolPanel order. Smoothing defaults to 1 (0 on mobile upstream). */
export const BRUSH_MODES: ModeDef[] = [
  brush("roundBrush", { size: { min: 1, max: 100, step: 1, default: 5, eraser: 10 }, pattern: { default: 0 }, smoothing: { default: 1, eraser: 1 } }),
  brush("sketchBrush", { size: { min: 1, max: 10, step: 1, default: 2, eraser: 2 }, density: { default: 5, eraser: 10 } }),
  brush("fillBrush", { size: { min: 1, max: 5, step: 1, default: 1, eraser: 1 }, pattern: { default: 0 }, smoothing: { default: 1, eraser: 1 } }),
  brush("airBrush", { size: { min: 10, max: 300, step: 10, default: 150, eraser: 150 }, speed: { default: 10, eraser: 10 }, density: { default: 5, eraser: 10 } }),
  brush("sprayBrush", {
    size: { min: 10, max: 300, step: 10, default: 150, eraser: 150 },
    speed: { default: 3, eraser: 3 },
    density: { default: 10, eraser: 10 },
    dotsSize: { default: 3, eraser: 3 },
  }),
  brush("circlesBrush", { size: { min: 5, max: 150, step: 5, default: 50, eraser: 50 }, speed: { default: 3, eraser: 3 } }),
];

const shape = (id: string, icon: string, extra: Partial<ModeDef> = {}): ModeDef => ({ id, icon, opacity: 1, ...extra });
export const GEOMETRY_MODES: ModeDef[] = [
  shape("rectangle", "rectangleTool.svg", { radius: { max: 100, label: "corners" }, rotation: { max: 180, step: 5 } }),
  shape("square", "squareTool.svg", { radius: { max: 100, label: "corners" }, rotation: { max: 180, step: 5 } }),
  shape("oval", "ovalTool.svg", { rotation: { max: 180, step: 5 } }),
  shape("circle", "circleTool.svg"),
  shape("freeLine", "freeLineTool.svg", { size: { min: 1, max: 100, step: 1, default: 2 } }),
  shape("hortoLine", "hortoLineTool.svg", { size: { min: 1, max: 100, step: 1, default: 2 } }),
];
export const GRADIENT_MODES: ModeDef[] = [
  shape("linear", "linearGradient.svg"),
  shape("radial", "radialGradient.svg", { radius: { max: 300, label: "inner" } }),
  shape("invertedRadial", "invertedRadialGradient.svg", { radius: { max: 300, label: "inner" } }),
];
export const STAMP_MODE: ModeDef = shape("stamp", "stampTools.svg", { size: { min: 20, max: 500, step: 10, default: 200 }, rotation: { max: 360, step: 15 }, mirror: true });
export const TEXT_MODE: ModeDef = shape("text", "textTools.svg", { size: { min: 10, max: 100, step: 1, default: 20 }, rotation: { max: 360, step: 15 } });

export const TOOLS: { id: ToolId; icon: string; modes: ModeDef[] }[] = [
  { id: "brush", icon: "brushTools.svg", modes: BRUSH_MODES },
  { id: "geometry", icon: "geometryTools.svg", modes: GEOMETRY_MODES },
  { id: "gradient", icon: "gradientTools.svg", modes: GRADIENT_MODES },
  { id: "stamp", icon: "stampTools.svg", modes: [STAMP_MODE] },
  { id: "text", icon: "textTools.svg", modes: [TEXT_MODE] },
  { id: "eraser", icon: "eraserTools.svg", modes: BRUSH_MODES },
];

/** The values of every setting a mode has, for the tool or the eraser. */
export interface ModeValues {
  opacity: number;
  size: number;
  speed: number;
  density: number;
  dotsSize: number;
  smoothing: number;
  pattern: number;
  radius: number;
  rotation: number;
  mirror: boolean;
}

export function defaultValues(m: ModeDef, eraser = false): ModeValues {
  const pick = (s?: { default: number; eraser?: number }) => (s ? (eraser ? (s.eraser ?? s.default) : s.default) : 0);
  return {
    opacity: eraser ? (m.eraserOpacity ?? 1) : m.opacity,
    size: pick(m.size),
    speed: pick(m.speed),
    density: pick(m.density),
    dotsSize: pick(m.dotsSize),
    smoothing: pick(m.smoothing),
    pattern: eraser ? 0 : (m.pattern?.default ?? 0),
    radius: 0,
    rotation: 0,
    mirror: false,
  };
}

/** The timer interval of a brush (processTimer): 15 ms, or 300 / speed. */
export const brushInterval = (m: ModeDef, v: ModeValues) => (m.speed ? 300 / v.speed : 15);

/** Spray brush: particles per tick (numberOfParticles). */
export const sprayParticles = (size: number, density: number) => Math.max(1, size * size * 0.001) * density;

// ------------------------------------------------------------ palettes

export const PALETTES: string[][] = [
  ["#000000", "#e87836", "#e8ba36", "#75d11c", "#1cd1d1", "#1c8cd1", "#cc78d6", "#e07070", "#ffffff"],
  ["#1a1a1a", "#333333", "#4d4d4d", "#666666", "#808080", "#999999", "#b3b3b3", "#cccccc", "#e6e6e6"],
  ["#730c0c", "#991010", "#be1515", "#ea1313", "#ee3939", "#f26161", "#f88585", "#faadad", "#fcd7d7"],
  ["#73330c", "#994710", "#be5915", "#ea6913", "#ee7d39", "#f29b61", "#f8b385", "#faccad", "#fce6d7"],
  ["#735c0c", "#997d10", "#be9c15", "#eabf13", "#eec639", "#f2d561", "#f8e185", "#faebad", "#fcf4d7"],
  ["#35730c", "#479910", "#5dbe15", "#69ea13", "#81ee39", "#9bf261", "#b6f885", "#ccfaad", "#e6fcd7"],
  ["#0c7333", "#109944", "#15be59", "#13ea64", "#39ee81", "#61f298", "#85f8b3", "#adfacc", "#d7fce6"],
  ["#0c5e73", "#107d99", "#15a0be", "#13bfea", "#39caee", "#61d5f2", "#85e1f8", "#adebfa", "#d7f5fc"],
  ["#0c3573", "#104799", "#155dbe", "#1369ea", "#3981ee", "#619bf2", "#85b6f8", "#adccfa", "#d7e6fc"],
  ["#330c73", "#471099", "#5915be", "#6913ea", "#7d39ee", "#9b61f2", "#b385f8", "#ccadfa", "#e5d7fc"],
  ["#5c0c73", "#7a1099", "#9c15be", "#ba13ea", "#c639ee", "#d161f2", "#de85f8", "#e9adfa", "#f4d7fc"],
  ["#730c35", "#991047", "#be155d", "#ea1369", "#ee3981", "#f2619b", "#f885b3", "#faadcc", "#fcd7e6"],
];

/** BackgroundColorSelector palette. */
export const BACKGROUND_COLORS = ["#ffffff", "#e87836", "#e8ba36", "#75d11c", "#1cd1d1", "#1c8cd1", "#cc78d6", "#e07070", "#000000"];

/** sketch.js backgroundImageSet, without its first entry ("no image"). */
export const BACKGROUND_IMAGES = [
  ...Array.from({ length: 10 }, (_, i) => `activities/photo_hunter/resource/photo${i + 1}.svg`),
  ...[
    "algebra_by",
    "align4_2players",
    "bargame",
    "braille_alphabets",
    "categorization",
    "click_on_letter",
    "color_mix",
    "colors",
    "crane",
    "enumerate",
    "family",
    "followline",
    "football",
    "gletters",
    "hangman",
    "hanoi_real",
    "instruments",
    "land_safe",
    "magic-hat-minus",
    "menu",
    "missing-letter",
    "mosaic",
    "redraw",
    "scalesboard",
    "smallnumbers",
    "smallnumbers2",
    "submarine",
    "sudoku",
    "tic_tac_toe",
    "wordsgame",
  ].map((a) => `activities/${a}/resource/background.svg`),
  "activities/color_mix/resource/background2.svg",
];

/** StampTool.qml stamps. */
export const STAMPS = [
  "activities/babymatch/resource/images/star.svg",
  "activities/babymatch/resource/images/sun.svg",
  "activities/sketch/resource/moon.svg",
  "activities/sketch/resource/heart.svg",
  "core/resource/player_1.svg",
  "activities/ballcatch/resource/tux.svg",
  "activities/memory/resource/child.svg",
  "activities/positions/resource/boy.svg",
  ...[
    "01_cat",
    "02_pig",
    "03_bear",
    "04_hippopotamus",
    "05_penguin",
    "06_cow",
    "07_sheep",
    "08_turtle",
    "09_panda",
    "10_chicken",
    "11_redbird",
    "12_wolf",
    "13_monkey",
    "14_fox",
    "15_bluebirds",
    "16_elephant",
    "17_lion",
    "18_gnu",
    "19_bluebaby",
    "20_greenbaby",
    "21_frog",
  ].map((a) => `activities/memory/resource/${a}.svg`),
  "activities/submarine/resource/whale.svg",
  ...["cat", "chicken", "cow", "dog", "duck", "horse", "owl", "pig", "sheep"].map((a) => `activities/explore_farm_animals/resource/animals/${a}.svg`),
  ...["apple", "banana", "cherries", "lemon", "orange", "pear", "pineapple", "plum", "grapes", "peach", "strawberry", "watermelon"].map(
    (f) => `activities/enumerate/resource/${f}.svg`,
  ),
  "activities/ballcatch/resource/ball.svg",
  "activities/mosaic/resource/oil_paint.svg",
  "activities/mosaic/resource/pencil.svg",
  ...[
    "bell",
    "bicycle",
    "bottle",
    "car",
    "carrot",
    "egg",
    "flower",
    "flowerpot",
    "football",
    "fusee",
    "glass",
    "house",
    "lamp",
    "sofa",
    "tree",
    "tuxhelico",
    "tuxplane",
  ].map((a) => `activities/babymatch/resource/images/${a}.svg`),
];

// ------------------------------------------------------------- patterns

/**
 * Qt's brush patterns (items.patternList) as 8 × 8 tiles, true where the
 * pattern paints: Solid, Hor, Ver, Cross, BDiag, FDiag, DiagCross, then
 * Dense7 … Dense1 (6 % to 94 % of the pixels).
 */
export const PATTERN_COUNT = 14;
export function patternTile(index: number): boolean[][] {
  const tile = (f: (x: number, y: number) => boolean) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => f(x, y)));
  const dense = (level: number) => {
    // Qt's dense patterns, as the share of painted pixels in an ordered dither
    const bayer = [
      [0, 32, 8, 40, 2, 34, 10, 42],
      [48, 16, 56, 24, 50, 18, 58, 26],
      [12, 44, 4, 36, 14, 46, 6, 38],
      [60, 28, 52, 20, 62, 30, 54, 22],
      [3, 35, 11, 43, 1, 33, 9, 41],
      [51, 19, 59, 27, 49, 17, 57, 25],
      [15, 47, 7, 39, 13, 45, 5, 37],
      [63, 31, 55, 23, 61, 29, 53, 21],
    ];
    return tile((x, y) => bayer[y][x] < level * 64);
  };
  switch (index) {
    case 0:
      return tile(() => true);
    case 1:
      return tile((_, y) => y === 0);
    case 2:
      return tile((x) => x === 0);
    case 3:
      return tile((x, y) => x === 0 || y === 0);
    case 4:
      return tile((x, y) => (x + y) % 8 === 7);
    case 5:
      return tile((x, y) => x === y);
    case 6:
      return tile((x, y) => x === y || (x + y) % 8 === 7);
    default: {
      // Dense7 (6 %) … Dense1 (94 %)
      const shares = [0.06, 0.12, 0.37, 0.5, 0.63, 0.88, 0.94];
      return dense(shares[index - 7]);
    }
  }
}

// ------------------------------------------------------------ smoothing

export interface Point {
  x: number;
  y: number;
}

export const midPoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const ease = (x: number) => 1 - Math.sqrt(1 - x * x);

/**
 * smoothedProcess: with a smoothing radius the drawn point lags behind the
 * pointer, held by an invisible string of that length. Returns the new
 * drawn point, or null when the pointer is still within the radius.
 */
export function lazyPoint(pointer: Point, anchor: Point, radius: number, friction = 0.05): Point | null {
  const dx = pointer.x - anchor.x;
  const dy = pointer.y - anchor.y;
  const distance = Math.hypot(dx, dy);
  if (radius <= 0) return distance === 0 ? null : pointer;
  if (Math.round((distance - radius) * 10) / 10 <= 0) return null;
  const angle = Math.atan2(dy, dx) + Math.PI / 2;
  const d = (distance - radius) * ease(1 - friction);
  return { x: anchor.x + Math.sin(angle) * d, y: anchor.y - Math.cos(angle) * d };
}

// ------------------------------------------------------------- geometry

/** Rectangle and oval: drawn from their centre (rectangleProcess). */
export function boxFromCentre(start: Point, p: Point, square = false) {
  let hw = Math.abs(p.x - start.x);
  let hh = Math.abs(p.y - start.y);
  if (square) hw = hh = Math.min(hw, hh);
  return { x: start.x - hw, y: start.y - hh, w: hw * 2, h: hh * 2 };
}

/** Horizontal or vertical line: whichever is longer. */
export function hortoEnd(start: Point, p: Point): Point {
  return Math.abs(p.x - start.x) > Math.abs(p.y - start.y) ? { x: p.x, y: start.y } : { x: start.x, y: p.y };
}

// --------------------------------------------------------------- colours

export function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** "#rrggbb" with an alpha, for canvas styles. */
export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// ---------------------------------------------------------------- undo

/**
 * GImageGrabber's undo/redo: every finished action pushes a state; the
 * first state (the empty canvas, or the oldest kept) is never undone, and
 * at most `max` undos are kept.
 */
export class History<T> {
  private undoStack: T[] = [];
  private redoStack: T[] = [];
  constructor(public max = 10) {}

  push(state: T) {
    this.undoStack.push(state);
    while (this.undoStack.length > this.max + 1) this.undoStack.shift();
    this.redoStack = [];
  }
  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }
  get canUndo() {
    return this.undoStack.length > 1;
  }
  get canRedo() {
    return this.redoStack.length > 0;
  }
  /** The state to show after undoing, or null. */
  undo(): T | null {
    if (!this.canUndo) return null;
    this.redoStack.push(this.undoStack.pop()!);
    return this.undoStack[this.undoStack.length - 1];
  }
  redo(): T | null {
    const s = this.redoStack.pop();
    if (s === undefined) return null;
    this.undoStack.push(s);
    return s;
  }
}
