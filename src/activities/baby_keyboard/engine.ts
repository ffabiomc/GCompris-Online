// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/baby_keyboard/baby_keyboard.js: a typed
// character is shown big and spoken; any other key makes a click.

export const BACKSPACE = "⌫";
export const NEWLINE = "↲";

/** VirtualKeyboard layout of Baby_keyboard.qml. */
export const ROWS = ["0123456789", "ABCDEFGHI", "JKLMNOPQR", `STUVWXYZ${BACKSPACE}${NEWLINE}`].map((r) => [...r]);

const SILENT = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Tab", "Escape", "Dead", "Process", "Unidentified"]);

/** What a key (KeyboardEvent.key, or a virtual key) does. */
export function keyAction(key: string): "char" | "click" | null {
  if (key === BACKSPACE || key === NEWLINE) return "click";
  if ([...key].length === 1) return key.trim() ? "char" : "click";
  return SILENT.has(key) ? null : "click";
}
