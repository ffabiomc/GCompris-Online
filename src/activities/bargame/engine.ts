// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/bargame/bargame.js (no DOM): players take
// turns putting min..max balls in the row of holes; whoever fills the last
// hole loses.

export const MODES = [
  { min: 1, max: 4, boardSize: 15 },
  { min: 2, max: 6, boardSize: 19 },
  { min: 3, max: 6, boardSize: 29 },
];
export const LEVELS = 4;

export type Player = 1 | 2;

export class Bargame {
  /** Owner of each filled hole. */
  holes: Player[] = [];
  loser: Player | 0 = 0;
  /** Board positions (indices of the last ball) Tux aims for. */
  readonly listWin: number[];

  constructor(
    readonly mode: (typeof MODES)[number],
    readonly level: number,
    public toPlay: Player = 1,
  ) {
    this.listWin = winPlaces(mode, level);
  }

  get filled(): number {
    return this.holes.length;
  }

  get over(): boolean {
    return this.loser !== 0;
  }

  /** Puts `n` balls for the player to play; returns the loser if any. */
  play(n: number): Player | 0 {
    if (this.over) return 0;
    const p = this.toPlay;
    for (let i = 0; i < n && this.filled < this.mode.boardSize; i++) this.holes.push(p);
    if (this.filled >= this.mode.boardSize) this.loser = p;
    else this.toPlay = p === 1 ? 2 : 1;
    return this.loser;
  }

  /** How many balls Tux puts (machinePlay upstream). */
  tuxChoice(rand: () => number = Math.random): number {
    const { min, max } = this.mode;
    const moveCount = this.filled - 1;
    const playable: number[] = [];
    for (let x = min; x <= max; x++) if (this.listWin.includes(x + moveCount)) playable.push(x);
    if (playable.length) return playable[Math.floor(rand() * playable.length)];
    return Math.round(rand() * (max - min) + min);
  }
}

/** calculateWinPlaces upstream: the more the level, the more Tux knows. */
export function winPlaces(mode: (typeof MODES)[number], level: number): number[] {
  const { min, max, boardSize } = mode;
  const period = min + max;
  const winnersList: number[] = [];
  for (let x = 0; x < min; x++) winnersList.push((boardSize - 1 - x) % period);
  let winners: number[] = [];
  for (let x = period + 1; x < boardSize; x++) if (winnersList.includes((x + 1) % period)) winners.push(x);
  const levelWin = level * min;
  if (levelWin === 0) return [];
  winners = winners.slice(-levelWin);
  if (level === LEVELS - 1) winners = winners.slice(1);
  return winners;
}
