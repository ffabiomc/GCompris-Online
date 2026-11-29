// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/share/share.js and Share.qml: a
// sub-level (fixed or randomised), the candies already given, the rest that
// goes to the basket, and the answer check.

import type { Translated } from "../../core/types";

export interface ShareSubLevel {
  instruction?: Translated | string;
  randomisedInputData: boolean;
  totalBoys?: number;
  totalGirls?: number;
  totalCandies?: number;
  forceShowBasket?: boolean;
  placedInGirls?: number;
  placedInBoys?: number;
  maxBoys?: number;
  maxGirls?: number;
  maxCandies?: number;
  alreadyPlaced?: boolean;
}
export interface ShareLevel {
  shuffle: boolean;
  subLevels: ShareSubLevel[];
}

export const MAX_PER_CARD = 6;

export interface Setup {
  boys: number;
  girls: number;
  candies: number;
  placedInGirls: number;
  placedInBoys: number;
  /** candies already given before the child is placed */
  used: number;
  rest: number;
  showBasket: boolean;
}

/** setUp: the numbers of a sub-level. */
export function setUp(s: ShareSubLevel, rand = Math.random): Setup {
  let boys: number;
  let girls: number;
  let candies: number;
  let pg = 0;
  let pb = 0;
  let showBasket: boolean;
  if (!s.randomisedInputData) {
    boys = s.totalBoys ?? 0;
    girls = s.totalGirls ?? 0;
    candies = s.totalCandies ?? 0;
    pg = s.placedInGirls ?? 0;
    pb = s.placedInBoys ?? 0;
    showBasket = false;
  } else {
    boys = Math.floor(rand() * (s.maxBoys ?? 1)) + 1;
    girls = Math.floor(rand() * (s.maxGirls ?? 1)) + 1;
    const sum = boys + girls;
    candies = Math.min(Math.floor(rand() * 6 * sum) + sum, s.maxCandies ?? Infinity);
    if (s.alreadyPlaced) {
      const maxPlaced = Math.floor(candies / sum) - 1;
      const placedInSum = Math.min(3, Math.max(0, maxPlaced / sum));
      for (let i = 0; i < placedInSum; i++) {
        if (Math.round(rand()) === 1) pb++;
        else pg++;
      }
    }
    showBasket = true;
  }
  const children = boys + girls;
  const rest = candies - Math.floor(candies / children) * children;
  return {
    boys,
    girls,
    candies,
    placedInGirls: pg,
    placedInBoys: pb,
    used: girls * pg + boys * pb,
    rest,
    showBasket: showBasket || s.forceShowBasket === true || rest !== 0,
  };
}

export interface Card {
  kind: "girl" | "boy" | "basket";
  count: number;
}

/** check: every child placed holds the share, and the basket the rest. */
export function isRight(setup: Setup, cards: Card[]): boolean {
  const children = setup.boys + setup.girls;
  if (cards.length < children) return false;
  const share = Math.floor(setup.candies / children);
  let ok = 0;
  let basket = 0;
  for (const c of cards) {
    if (c.kind === "basket") basket = c.count;
    else if (c.count === share) ok++;
  }
  return ok === children && (setup.rest === 0 || setup.rest === basket);
}
