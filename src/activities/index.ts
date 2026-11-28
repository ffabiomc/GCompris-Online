// SPDX-License-Identifier: GPL-3.0-or-later
// Registry of activity engines. Several upstream activities can share one
// engine (algebra_plus, algebra_minus, algebra_by and algebra_div all use
// "algebra", exactly as they share algebra_by/algebra.js upstream).
// Engines are loaded lazily so each one becomes its own chunk.

import type { Engine } from "../core/types";

export const engines: Record<string, () => Promise<Engine>> = {
  algebra: () => import("./algebra/view").then((m) => m.algebraEngine),
};
