// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/family/family.js and Family.qml's pair check
// (no DOM). family: name the relation; family_find_relative: select the pair.

import type { Translated } from "../../core/types";

export type FamilyMode = "family" | "find_relative";

export interface FamilyTree {
  /** [x1, y1, x2, y2] in grid units (8 × 5). */
  edgeList: [number, number, number, number][];
  /** [x, y], 1-based. */
  nodePositions: [number, number][];
  /** Where the "Me" and "?" labels go: 0 = left, 1 = right. */
  captions: [number, number];
  nodeValue: string[];
  /** -1 / 1 form the pair to find; 0 is not part of it. */
  nodeWeights: number[];
  currentState: ("active" | "activeTo" | "deactivate")[];
  /** 1 = married (rings are drawn). */
  edgeState: number[];
  answer: Translated[];
  options: Translated[];
}

export const isPair = (tree: FamilyTree, a: number, b: number) => a !== b && tree.nodeWeights[a] !== 0 && tree.nodeWeights[a] === -tree.nodeWeights[b];

export const meIndex = (tree: FamilyTree) => tree.currentState.indexOf("active");
export const questionIndex = (tree: FamilyTree) => tree.currentState.indexOf("activeTo");
