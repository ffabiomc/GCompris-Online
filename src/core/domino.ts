// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/Domino.qml and DominoNumber.qml: a domino whose
// halves show a value as dots, arabic or roman numbers, or images.
// Shared by smallnumbers2 (gletters) and reversecount.

import { el } from "./core";
import type { Setting } from "./types";

export const DOMINO = { DOT: 1, NUMBER: 2, ROMAN: 3, IMAGE: 4 } as const;
const ROMANS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

/** Pip positions (column, row on a 3 × 3 grid) for 0 to 9 dots. */
const PIPS: [number, number][][] = [
  [],
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
];

/** The "Select Domino Representation" setting (ActivityConfig.qml). */
export const dominoSetting = (): Setting => ({
  type: "choice",
  key: "domino",
  label: "dominoRepresentation",
  default: DOMINO.DOT,
  choices: [
    { value: DOMINO.DOT, label: "dots" },
    { value: DOMINO.NUMBER, label: "arabicNumbers" },
    { value: DOMINO.ROMAN, label: "romanNumbers" },
    { value: DOMINO.IMAGE, label: "images" },
  ],
});

/** Fills a domino half with value v (0 to 9) in the given style. */
export function fillHalf(half: HTMLElement, v: number, style: number, asset: (p: string) => string): void {
  half.replaceChildren();
  if (style === DOMINO.NUMBER) half.textContent = String(v);
  else if (style === DOMINO.ROMAN) half.textContent = ROMANS[v];
  else
    for (const [cx, cy] of PIPS[v] ?? []) {
      const pip = style === DOMINO.IMAGE ? el("img", { className: "domino-pip-img", src: asset("activities/memory-enumerate/resource/butterfly.svg"), alt: "" }) : el("span", { className: "domino-pip" });
      pip.style.left = `${18 + cx * 32}%`;
      pip.style.top = `${18 + cy * 32}%`;
      half.append(pip);
    }
}

/** A domino showing a and b. */
export function dominoElement(a: number, b: number, style: number, asset: (p: string) => string): HTMLElement {
  const node = el("div", { className: "domino" });
  for (const v of [a, b]) {
    const half = el("div", { className: "domino-half" });
    fillHalf(half, v, style, asset);
    node.append(half);
  }
  return node;
}
