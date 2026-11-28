// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/memory/memory.js and math_util.js (no DOM).
// Shared by memory and its 21 variants (images, words, letters, sounds,
// enumeration, arithmetic tables; alone, against Tux or with 2 players).

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export type Sound = string | { voice: string };
export type Text = string | number | Translated;

export interface RepeaterItem {
  itemX: number;
  itemY: number;
  itemSize: number;
  itemRotation: number;
  itemSource: string;
}

export interface Generator {
  generator: string;
  table: number;
}

/** One level of a memory dataset. Each list holds pairs: [face 1, face 2]. */
export interface MemoryLevel {
  columns: number;
  rows: number;
  images?: [string, string][];
  sounds?: [Sound, Sound][];
  texts?: [Text, Text][] | Generator;
  repeaterModels?: [RepeaterItem[] | "", RepeaterItem[] | ""][];
}

export interface Face {
  image: string;
  sound: Sound;
  text: Text;
  repeater: RepeaterItem[];
}

export interface Card {
  face: Face;
  matchCode: number;
}

type Rand = () => number;

// ------------------------------------------------------------ math_util.js

const SIGNS = { plus: "+", minus: "−", times: "×", divide: "÷" };

export function getAddTable(table: number, rand: Rand = Math.random): [string, number][] {
  const r: [string, number][] = [];
  for (let i = 1; i <= 10; i++) {
    r.push([rand() < 0.5 ? `${table} ${SIGNS.plus} ${i}` : `${i} ${SIGNS.plus} ${table}`, table + i]);
  }
  return r;
}

export function getMinusTable(table: number): [string, number][] {
  const r: [string, number][] = [];
  for (let i = 1; i <= 10; i++) r.push([`${i + table} ${SIGNS.minus} ${table}`, i]);
  return r;
}

export function getMultTable(table: number, rand: Rand = Math.random): [string, number][] {
  const r: [string, number][] = [];
  for (let i = 1; i <= 10; i++) {
    r.push([rand() < 0.5 ? `${table} ${SIGNS.times} ${i}` : `${i} ${SIGNS.times} ${table}`, table * i]);
  }
  return r;
}

export function getDivTable(table: number): [string, number][] {
  const r: [string, number][] = [];
  for (let i = 1; i <= 10; i++) r.push([`${i * table} ${SIGNS.divide} ${table}`, i]);
  return r;
}

/** Keeps one operation per result, so two cards never share an answer. */
export function removeDuplicates(all: [string, number][], rand: Rand = Math.random): [string, number][] {
  const result: [string, number][] = [];
  for (const line of shuffle(all, rand)) if (!result.some((r) => r[1] === line[1])) result.push(line);
  return result;
}

export function generate(g: Generator, rand: Rand = Math.random): [string, number][] {
  const t = g.table;
  switch (g.generator) {
    case "getAddTable":
      return getAddTable(t, rand);
    case "getMinusTable":
      return getMinusTable(t);
    case "getMultTable":
      return getMultTable(t, rand);
    case "getDivTable":
      return getDivTable(t);
    case "getAddMinusTable":
      return removeDuplicates([...getAddTable(t, rand), ...getMinusTable(t)], rand);
    case "getMultDivTable":
      return removeDuplicates([...getMultTable(t, rand), ...getDivTable(t)], rand);
    case "getAddMinusMultDivTable":
      return removeDuplicates([...getAddTable(t, rand), ...getMinusTable(t), ...getMultTable(t, rand), ...getDivTable(t)], rand);
  }
  throw new Error(`Unknown memory generator ${g.generator}`);
}

// --------------------------------------------------------------- memory.js

/** initLevel upstream: picks rows × columns / 2 random pairs and shuffles the cards. */
export function buildCards(level: MemoryLevel, rand: Rand = Math.random): Card[] {
  const texts = level.texts && !Array.isArray(level.texts) ? generate(level.texts, rand) : level.texts;
  const lists = [level.images, level.sounds, texts, level.repeaterModels];
  const maxData = Math.max(...lists.map((l) => l?.length ?? 0));
  const nbOfPair = (level.rows * level.columns) / 2;
  if (nbOfPair > maxData) throw new Error(`Memory dataset has ${maxData} pairs, level needs ${nbOfPair}`);

  const ids = shuffle([...Array(maxData).keys()], rand);
  const cards: Card[] = [];
  for (let ix = 0; ix < nbOfPair; ix++) {
    const id = ids[ix];
    for (const j of [0, 1] as const) {
      const rep = level.repeaterModels?.[id]?.[j];
      cards.push({
        matchCode: ix,
        face: {
          image: level.images?.[id]?.[j] ?? "",
          sound: level.sounds?.[id]?.[j] ?? "",
          text: texts?.[id]?.[j] ?? "",
          repeater: Array.isArray(rep) ? rep : [],
        },
      });
    }
  }
  return shuffle(cards, rand);
}

export type Player = 0 | 1; // 0: the child (player 1), 1: Tux or player 2

export interface Resolution {
  match: boolean;
  /** Who plays next. */
  turn: Player;
  /** All cards found. */
  done: boolean;
}

/** Game state: which cards are face up, found, already seen; turns and scores. */
export class MemoryGame {
  readonly found: boolean[];
  /** Cards that have been seen at least once (Tux remembers them). */
  readonly shown: boolean[];
  readonly selected: number[] = [];
  readonly scores: [number, number] = [0, 0];
  turn: Player = 0;

  constructor(
    readonly cards: Card[],
    /** "tux" or "two" players take turns; "solo" never switches. */
    readonly mode: "solo" | "tux" | "two",
  ) {
    this.found = cards.map(() => false);
    this.shown = cards.map(() => false);
  }

  canSelect(i: number): boolean {
    return !this.found[i] && !this.selected.includes(i) && this.selected.length < 2;
  }

  select(i: number): void {
    if (!this.canSelect(i)) return;
    this.selected.push(i);
    this.shown[i] = true;
  }

  /** reverseCardsIfNeeded upstream, once two cards are face up. */
  resolve(): Resolution {
    const [a, b] = this.selected.splice(0, 2);
    const match = this.cards[a].matchCode === this.cards[b].matchCode;
    if (match) {
      this.found[a] = this.found[b] = true;
      this.scores[this.turn]++;
    } else if (this.mode !== "solo") {
      this.turn = this.turn === 0 ? 1 : 0;
    }
    return { match, turn: this.turn, done: this.found.every(Boolean) };
  }

  /** With Tux: the child wins with strictly more pairs. */
  get childWon(): boolean {
    return this.mode !== "tux" || this.scores[0] > this.scores[1];
  }

  /**
   * chooseCard upstream: Tux plays well with probability currentLevel / levelCount,
   * using cards already seen; otherwise he picks a random face-down card.
   */
  tuxChoice(level: number, levelCount: number, rand: Rand = Math.random): number {
    const faceDown = (i: number) => !this.found[i] && !this.selected.includes(i);
    if (rand() * levelCount < level) {
      for (let i = 0; i < this.cards.length; i++) {
        for (let j = 0; j < this.cards.length; j++) {
          if (i !== j && !this.found[i] && !this.found[j] && this.shown[i] && this.shown[j] && this.cards[i].matchCode === this.cards[j].matchCode) {
            if (faceDown(i)) return i;
            if (faceDown(j)) return j;
          }
        }
      }
    }
    const options = this.cards.map((_, i) => i).filter(faceDown);
    return options[Math.floor(rand() * options.length)];
  }
}

/** Text to speak for a voice path when there is no recording ("alphabet/U0031" → "1"). */
export function voiceText(voicePath: string): string {
  const name = voicePath.split("/").pop() ?? "";
  const codes = name.match(/U[0-9A-F]{4}/g);
  return codes ? codes.map((c) => String.fromCodePoint(parseInt(c.slice(1), 16))).join("") : name;
}
