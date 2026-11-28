// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/NumPad.qml: digits 0-4 in a column on the left,
// 5-9 on the right, plus a backspace key, so the activity works on touch screens.

import { el } from "./core";
import { t } from "./i18n";

export interface NumPad {
  element: HTMLElement;
  answer: string;
  maxDigits: number;
  enabled: boolean;
  reset(): void;
  /** Handles a physical key. Returns true if it was a digit or backspace. */
  key(e: KeyboardEvent): boolean;
}

/** `decimal`: adds a key for the decimal separator (e.g. ","), also typed with "," or ".". */
export function createNumPad(onChange: (answer: string) => void, options: { decimal?: string } = {}): NumPad {
  const pad: NumPad = {
    element: el("div", { className: "numpad" }),
    answer: "",
    maxDigits: 3,
    enabled: true,
    reset() {
      pad.answer = "";
      onChange(pad.answer);
    },
    key(e) {
      if (/^[0-9]$/.test(e.key)) {
        type(e.key);
        return true;
      }
      if (options.decimal && (e.key === "," || e.key === ".")) {
        type(options.decimal);
        return true;
      }
      if (e.key === "Backspace") {
        backspace();
        return true;
      }
      return false;
    },
  };

  function type(digit: string) {
    if (!pad.enabled || pad.answer.length >= pad.maxDigits) return;
    if (digit === options.decimal && pad.answer.includes(digit)) return;
    pad.answer += digit;
    onChange(pad.answer);
  }
  function backspace() {
    if (!pad.enabled || !pad.answer) return;
    pad.answer = pad.answer.slice(0, -1);
    onChange(pad.answer);
  }

  const column = (digits: number[], extra?: HTMLElement) => {
    const col = el("div", { className: "numpad-column" });
    for (const d of digits) {
      const b = el("button", { type: "button", className: `numpad-key d${d}`, textContent: String(d) });
      b.addEventListener("click", () => type(String(d)));
      col.append(b);
    }
    if (extra) col.append(extra);
    return col;
  };
  const back = el("button", { type: "button", className: "numpad-key backspace", textContent: "⌫" });
  back.setAttribute("aria-label", t("backspace"));
  back.addEventListener("click", backspace);
  let sep: HTMLElement | undefined;
  if (options.decimal) {
    const decimal = options.decimal;
    sep = el("button", { type: "button", className: "numpad-key decimal", textContent: decimal });
    sep.addEventListener("click", () => type(decimal));
  }
  pad.element.append(column([0, 1, 2, 3, 4], sep), column([5, 6, 7, 8, 9], back));
  return pad;
}
