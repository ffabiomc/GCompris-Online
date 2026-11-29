import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DATASET, dropIndex, isRight, LEVELS, maxItems, moveItem, newTrain, sampleItems } from "./engine";

describe("railroad", () => {
  it("offers existing pictures and fills the sample grids", () => {
    for (let l = 0; l < LEVELS; l++) {
      for (const id of sampleItems(l)) expect(existsSync(`public/gcompris/activities/railroad/resource/${id}.svg`), id).toBe(true);
      expect(sampleItems(l).length % DATASET.columnsHorizontal[l]).toBe(0);
    }
  });

  it("builds trains of distinct wagons ending with a locomotive", () => {
    for (let l = 0; l < LEVELS; l++)
      for (let k = 0; k < 30; k++) {
        const t = newTrain(l);
        expect(t.length).toBe(DATASET.wagonsInAnswer[l]);
        expect(t[t.length - 1]).toMatch(/^loco/);
        expect(new Set(t).size).toBe(t.length);
        expect(maxItems(l)).toBe(t.length + 1);
      }
  });

  it("places drops and checks answers", () => {
    expect(dropIndex(-5, 100, 3)).toBe(0);
    expect(dropIndex(50, 100, 3)).toBe(1);
    expect(dropIndex(250, 100, 3)).toBe(3);
    expect(dropIndex(500, 100, 3)).toBe(3);
    expect(dropIndex(10, 100, 0)).toBe(0);
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(isRight(["wagon1", "loco2"], ["wagon1", "loco2"])).toBe(true);
    expect(isRight(["loco2", "wagon1"], ["wagon1", "loco2"])).toBe(false);
  });
});
