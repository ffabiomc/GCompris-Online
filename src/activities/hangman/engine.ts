// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/hangman/hangman.js.

export const LIVES = 6;

export class Hangman {
  readonly word: string;
  lives = LIVES;
  tried: string[] = [];

  constructor(word: string) {
    this.word = word;
  }

  /** The word with "_" for letters not found yet (spaces kept). */
  get hidden(): string[] {
    return [...this.word].map((c) => (c === " " || this.tried.includes(c.toLocaleLowerCase()) ? c : "_"));
  }

  get won(): boolean {
    return !this.hidden.includes("_");
  }

  get lost(): boolean {
    return this.lives === 0;
  }

  /** Tries a letter: "repeat", "good" or "bad" (which costs a life). */
  guess(letter: string): "repeat" | "good" | "bad" | "over" {
    if (this.won || this.lost) return "over";
    const l = letter.toLocaleLowerCase();
    if (this.tried.includes(l)) return "repeat";
    this.tried.push(l);
    if ([...this.word].some((c) => c.toLocaleLowerCase() === l)) return "good";
    this.lives--;
    return "bad";
  }
}

/** The virtual keyboard: the lesson's letters, sorted, in up to 3 rows. */
export function keyboardRows(words: string[], locale: string): string[][] {
  const letters: string[] = [];
  for (const w of words)
    for (const c of w) {
      const l = c.toLocaleLowerCase();
      if (l !== " " && !letters.includes(l)) letters.push(l);
    }
  letters.sort(new Intl.Collator(locale.replace("_", "-").split("@")[0]).compare);
  const rows: string[][] = [];
  let offset = 0;
  let row = 0;
  while (offset < letters.length) {
    const cols = letters.length <= 10 ? letters.length : Math.ceil((letters.length - offset) / (3 - row));
    rows.push(letters.slice(offset, offset + cols));
    offset += cols;
    row++;
  }
  return rows;
}
