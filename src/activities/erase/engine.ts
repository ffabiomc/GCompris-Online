// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/erase/erase.js (no DOM).
// Shared by erase (move over), erase_clic (click) and erase_2clic (double click).

export type EraseType = "erase" | "click" | "double_click";

export const LEVELS = 6;
export const SUBLEVELS = 6;

/** [file, horizontal alignment, vertical alignment] of the photos. */
export const PHOTOS: [string, "left" | "center" | "right", "top" | "center" | "bottom"][] = [
  ["alpaca.webp", "left", "top"], ["bee.webp", "left", "center"], ["butterfly.webp", "left", "center"],
  ["calf.webp", "center", "center"], ["camels.webp", "right", "center"], ["caterpillar.webp", "center", "center"],
  ["chamaeleon.webp", "left", "center"], ["cheetah.webp", "right", "top"], ["crab.webp", "center", "center"],
  ["dolphin.webp", "center", "top"], ["flying_fox.webp", "center", "bottom"], ["gibbon.webp", "center", "center"],
  ["giraffe.webp", "right", "center"], ["goat.webp", "right", "top"], ["gorilla.webp", "center", "center"],
  ["gosling.webp", "center", "top"], ["heron.webp", "center", "center"], ["horse.webp", "center", "top"],
  ["kingfisher.webp", "center", "top"], ["kitten.webp", "center", "center"], ["long_nosed_monkey.webp", "center", "top"],
  ["macaque.webp", "center", "center"], ["meerkats.webp", "center", "top"], ["northern_harrier.webp", "center", "center"],
  ["nubian_ibex.webp", "center", "top"], ["penguin.webp", "center", "top"], ["pika.webp", "center", "top"],
  ["red_panda.webp", "center", "center"], ["rhinoceros.webp", "center", "center"], ["spoonbills.webp", "left", "top"],
  ["squirrel.webp", "center", "top"], ["swans.webp", "right", "top"], ["toucan.webp", "left", "top"],
];

export const BLOCKS = ["transparent_square.svg", "transparent_square_yellow.svg", "transparent_square_green.svg"];

/**
 * initLevel upstream: 5 × 5 blocks on odd levels, 8 × 8 on even ones,
 * fewer on small screens (at least ~10 "ratio" units per block).
 */
export function gridSize(level: number, width: number, height: number, minBlock = 40): { nx: number; ny: number } {
  const n = (level % 2) * 3 + 5;
  return {
    nx: Math.max(2, Math.min(n, Math.floor(width / minBlock))),
    ny: Math.max(2, Math.min(n, Math.floor(height / minBlock))),
  };
}

/** Counts erased blocks (blockKilled upstream). */
export class EraseBoard {
  private erased = new Set<number>();

  constructor(readonly total: number) {}

  erase(i: number): boolean {
    if (this.erased.has(i)) return false;
    this.erased.add(i);
    return true;
  }

  isErased(i: number): boolean {
    return this.erased.has(i);
  }

  get done(): boolean {
    return this.erased.size === this.total;
  }
}
