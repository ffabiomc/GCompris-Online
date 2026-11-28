// SPDX-License-Identifier: GPL-3.0-or-later
// Registry of activity engines. Several upstream activities can share one
// engine, exactly as they share code upstream:
//   algebra      ← algebra_plus, algebra_minus, algebra_by, algebra_div
//   learn_digits ← learn_digits, learn_additions, learn_subtractions
//   babymatch    ← babymatch, babyshapes, imagename, geography, paintings,
//                  details, chronos, geo-country
//   memory       ← memory and its 21 variants (memory-tux, memory-math-*, ...)
// Engines are loaded lazily so each one becomes its own chunk.

import type { Engine } from "../core/types";

export const engines: Record<string, () => Promise<Engine>> = {
  algebra: () => import("./algebra/view").then((m) => m.algebraEngine),
  clickgame: () => import("./clickgame/view").then((m) => m.clickgameEngine),
  babymatch: () => import("./babymatch/view").then((m) => m.babymatchEngine),
  memory: () => import("./memory/view").then((m) => m.memoryEngine),
  learn_digits: () => import("./learn_digits/view").then((m) => m.learnDigitsEngine),
};
