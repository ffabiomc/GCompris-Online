// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/mosaic/mosaic.js: copy the model by
// picking an image and clicking the cells.

import { shuffle } from "../../core/core";

export interface MosaicLevel {
  nbOfCells: number;
  layout: [number, number][];
  modelDisplayLayout: "smaller" | "sameSize";
  images: string[];
}

export const EMPTY = "dice_0.svg";

export class Mosaic {
  readonly columns: number;
  readonly rows: number;
  readonly question: string[];
  answer: string[];

  constructor(readonly level: MosaicLevel, rnd: () => number = Math.random) {
    [this.columns, this.rows] = level.layout[0];
    this.question = shuffle([...level.images], rnd);
    this.answer = this.question.map(() => EMPTY);
  }

  set(i: number, image: string): void {
    this.answer[i] = image;
  }

  get done(): boolean {
    return this.answer.every((a, i) => a === this.question[i]);
  }
}
