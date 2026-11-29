// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/railroad/railroad.js: the level
// dataset, the random train to remember (wagons then the locomotive, on the
// right), where a dropped item goes, and the answer check.

export const LEVELS = 10;
export const SUBLEVELS = 3;

export const DATASET = {
  wagonsInAnswer: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
  memoryTime: [4, 4, 6, 6, 7, 7, 8, 8, 10, 10],
  columnsHorizontal: [3, 5, 3, 5, 3, 5, 3, 5, 3, 5],
  columnsVertical: [3, 4, 3, 4, 3, 4, 3, 4, 3, 4],
  locos: [8, 9, 4, 9, 4, 9, 4, 9, 4, 9],
  wagons: [4, 11, 8, 11, 8, 11, 8, 11, 8, 11],
};

/** generateUniqueId: the items offered in the sample zone. */
export function sampleItems(level: number): string[] {
  return [
    ...Array.from({ length: DATASET.locos[level] }, (_, i) => `loco${i}`),
    ...Array.from({ length: DATASET.wagons[level] }, (_, i) => `wagon${i}`),
  ];
}

/** initLevel: distinct random wagons, then a random locomotive at the end. */
export function newTrain(level: number, rand = Math.random): string[] {
  const loco = `loco${Math.floor(rand() * DATASET.locos[level])}`;
  const train: string[] = [];
  while (train.length < DATASET.wagonsInAnswer[level] - 1) {
    const id = `wagon${Math.floor(rand() * DATASET.wagons[level])}`;
    if (!train.includes(id)) train.push(id);
  }
  return [...train, loco];
}

/** The answer zone takes at most one item more than the answer. */
export const maxItems = (level: number) => DATASET.wagonsInAnswer[level] + 1;

/** getDropIndex: the slot for a drop at x in a row of `count` cells. */
export function dropIndex(x: number, cell: number, count: number, gap = 0): number {
  for (let i = 0; i < count; i++) {
    const left = cell * i;
    if (x < left && i === 0) return 0;
    if (left + cell + gap <= x && i === count - 1) return count;
    if (left <= x && x < left + cell + gap) return i + 1;
  }
  return 0;
}

export const isRight = (answer: string[], solution: string[]) =>
  answer.length === solution.length && answer.every((id, i) => id === solution[i]);

/** Moves an item of the answer to a new slot (listModel.move). */
export function moveItem(list: string[], from: number, to: number): string[] {
  const out = [...list];
  const [it] = out.splice(from, 1);
  out.splice(Math.min(to, out.length), 0, it);
  return out;
}
