// SPDX-License-Identifier: GPL-3.0-or-later
// Port of the logic of upstream src/activities/babymatch/ (babymatch.js,
// DragListItem.qml, DropAnswerItem.qml, ListWidget.qml), without DOM.
// Shared by babymatch, babyshapes, imagename, geography and paintings.

import type { Translated } from "../../core/types";

export interface BoardItem {
  pixmapfile?: string;
  /** Centre of the item, as a fraction of the board. */
  x?: number;
  y?: number;
  /** Size as a fraction of the board (pieces, backgrounds, texts). For a
   *  SHAPE_BACKGROUND_IMAGE: the source size in pixels. */
  width?: number;
  height?: number;
  type?: "SHAPE_BACKGROUND" | "SHAPE_BACKGROUND_IMAGE" | "DisplayText" | string;
  text?: Translated;
  toolTipText?: Translated;
  /** Voice path such as "geography/europe" (from upstream soundFile). */
  voice?: string;
}

export interface Board {
  instruction?: Translated;
  /** Set on the first board of a level: number of extra sub-levels. */
  numberOfSubLevel?: number;
  levels: BoardItem[];
}

export interface SplitBoard {
  /** Draggable pieces. Piece i belongs on spot i. */
  pieces: BoardItem[];
  backgrounds: BoardItem[];
  backgroundImage?: BoardItem;
  texts: BoardItem[];
}

export function splitBoard(board: Board): SplitBoard {
  const out: SplitBoard = { pieces: [], backgrounds: [], texts: [] };
  for (const item of board.levels) {
    if (item.type === undefined) out.pieces.push(item);
    else if (item.type === "DisplayText") out.texts.push(item);
    else if (item.type === "SHAPE_BACKGROUND_IMAGE") out.backgroundImage = item;
    else if (item.type === "SHAPE_BACKGROUND") out.backgrounds.push(item);
    // Other types (e.g. chronos "lesson") are not used by the ported activities.
  }
  return out;
}

/** Upstream removes the text before "|" (translation disambiguation). */
export function tooltipText(text: string): string {
  const parts = text.split("|");
  return parts.length > 1 ? parts[1] : text;
}

export interface Point {
  x: number;
  y: number;
}

/** getClosestSpot upstream: the nearest spot closer than maxDistance, or -1. */
export function closestSpot(p: Point, spots: Point[], maxDistance: number): number {
  let best = -1;
  let bestDist = Infinity;
  spots.forEach((s, i) => {
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return bestDist < maxDistance ? best : -1;
}

/** Where every piece is: on a spot (its index) or in the list (null). */
export class Placement {
  readonly onSpot: (number | null)[];

  constructor(readonly pieces: BoardItem[]) {
    this.onSpot = pieces.map(() => null);
  }

  /** Piece currently on `spot`, or -1. */
  occupant(spot: number): number {
    return this.onSpot.indexOf(spot);
  }

  /** Puts a piece on a spot. A piece already there goes back to the list; returns its index or -1. */
  place(piece: number, spot: number): number {
    const previous = this.occupant(spot);
    if (previous >= 0 && previous !== piece) this.onSpot[previous] = null;
    this.onSpot[piece] = spot;
    return previous === piece ? -1 : previous;
  }

  remove(piece: number): void {
    this.onSpot[piece] = null;
  }

  get allPlaced(): boolean {
    return this.onSpot.every((s) => s !== null);
  }

  /** A piece is right when its spot was made for the same image (duplicates are interchangeable). */
  isCorrect(piece: number): boolean {
    const spot = this.onSpot[piece];
    return spot !== null && this.pieces[spot].pixmapfile === this.pieces[piece].pixmapfile;
  }

  wrongPieces(): number[] {
    return this.pieces.map((_, i) => i).filter((i) => !this.isCorrect(i));
  }
}
