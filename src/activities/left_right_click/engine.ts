// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/left_right_click/left_right_click.js:
// left click sends the fish to the pond, right click the monkey to the tree.

import { shuffle } from "../../core/core";

export const LEVEL_CARDS = [5, 7, 10];

export type Card = "fish" | "monkey" | null;

/** initLevel: the cards of the grid; null is an empty cell. */
export function levelCards(level: number, rnd: () => number = Math.random): Card[] {
  const n = LEVEL_CARDS[level];
  const cards: Card[] = [];
  for (let i = 0; i < Math.floor(n / 2); i++) cards.push("monkey", "fish", null);
  if (level === 0) cards.push("fish");
  else if (level === 1) cards.push("monkey");
  return shuffle(cards, rnd);
}

/** Is the click (0 left, 2 right) the right one for the animal? */
export const goodClick = (card: Card, button: number) => (card === "fish" && button === 0) || (card === "monkey" && button === 2);
