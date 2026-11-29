// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/melody/Melody.qml: listen to the
// xylophone and play the same notes back.

export const LEVELS = 10;

/** initLevel: level + 3 notes on 2, 3 or 4 bars, and the delay between notes. */
export function melodyFor(level: number, rnd: () => number = Math.random): { notes: number[]; interval: number } {
  const parts = level < 2 ? 2 : level < 4 ? 3 : 4;
  return {
    notes: Array.from({ length: level + 3 }, () => Math.floor(rnd() * parts)),
    interval: 1200 - Math.min(500, 100 * (level + 1)),
  };
}
