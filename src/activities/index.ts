// SPDX-License-Identifier: GPL-3.0-or-later
// Registry of activity engines. Several upstream activities can share one
// engine, exactly as they share code upstream:
//   algebra      ← algebra_plus, algebra_minus, algebra_by, algebra_div
//   learn_digits ← learn_digits, learn_additions, learn_subtractions
// Engines are loaded lazily so each one becomes its own chunk.

import type { Engine } from "../core/types";

export const engines: Record<string, () => Promise<Engine>> = {
  algebra: () => import("./algebra/view").then((m) => m.algebraEngine),
  clickgame: () => import("./clickgame/view").then((m) => m.clickgameEngine),
  learn_digits: () => import("./learn_digits/view").then((m) => m.learnDigitsEngine),
};
