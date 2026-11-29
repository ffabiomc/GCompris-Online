// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/morse_code/MorseCode.qml (morseConverter,
// items.check): translate between letters/digits and Morse code.

export const MIDDLE_DOT = "·";

export const TABLE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--",
  N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.", "0": "-----",
};

export interface MorseLevel {
  values: [string, string[]];
  question: string | Record<string, string>;
  toAlpha: boolean;
  audioMode?: boolean;
}

/** morse2alpha: unknown codes are skipped. */
export function morseToAlpha(str: string): string {
  if (!str || str.split(" ")[0] === "") return "";
  const reverse = Object.fromEntries(Object.entries(TABLE).map(([k, v]) => [v, k]));
  return str
    .split(" ")
    .map((c) => reverse[c] ?? "")
    .join("");
}

/** alpha2morse: empty when a character has no code. */
export function alphaToMorse(str: string): string {
  const codes: string[] = [];
  for (const c of str) {
    if (!TABLE[c]) return "";
    codes.push(TABLE[c]);
  }
  return codes.join(" ");
}

export const dots = (s: string) => s.replace(/\./g, MIDDLE_DOT);
export const undots = (s: string) => s.replace(/·/g, ".");

/** questionValue: the value as shown, with middle dots. */
export const questionValue = (v: string) => dots(v);

/** The text typed, as the TextInput keeps it. */
export function normalizeInput(text: string, toAlpha: boolean): string {
  const t = dots(text).toUpperCase();
  return toAlpha ? t.replace(/[^A-Z0-9 ]/g, "") : t.replace(/[^·\- ]/g, "");
}

/** feedback.value: the conversion of the typed text. */
export function feedbackValue(text: string, toAlpha: boolean): string {
  return toAlpha ? dots(alphaToMorse(text.replace(/\W/g, ""))) : morseToAlpha(undots(text));
}

export function isCorrect(text: string, level: MorseLevel, value: string): boolean {
  return feedbackValue(normalizeInput(text, level.toAlpha), level.toAlpha) === questionValue(value);
}

/** maximumLength of the TextInput. */
export function maxLength(level: MorseLevel, value: string): number {
  const q = questionValue(value);
  return level.toAlpha ? q.split(" ").length + 1 : 5 * q.length;
}

/** The sounds of the repeat button: dots, dashes and a silence after each letter. */
export function soundSequence(value: string): ("dot" | "dash" | "silence")[] {
  const out: ("dot" | "dash" | "silence")[] = [];
  for (const ch of questionValue(value)) {
    const code = ".·- ".includes(ch) ? ch : alphaToMorse(ch);
    for (const c of code) {
      if (c === "-") out.push("dash");
      else if (c === "." || c === MIDDLE_DOT) out.push("dot");
    }
    out.push("silence");
  }
  return out;
}
