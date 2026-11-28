// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { formatMoney, makePayableStore, makeStore, payable as canPay, round2, sum, target, tuxPayment, type MoneyLevel } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
const own = activities.filter((a: { engine: string }) => a.engine === "money");

const payable = (pocket: number[], amount: number) => canPay(pocket.map((val) => ({ img: "", val })), amount);

describe("money engine", () => {
  it("formats money in the locale's currency", () => {
    expect(formatMoney(3, "pt_BR", false)).toMatch(/R\$\s?3$/);
    expect(formatMoney(3.5, "fr", true)).toMatch(/3,50\s?€/);
    expect(formatMoney(3, "en", false)).toMatch(/\$3/);
  });

  it("pays Tux's change with the largest pieces first", () => {
    const level: MoneyLevel = { numberOfItem: 1, minPrice: 1, maxPrice: 4, paid: 7, pocket: [{ img: "", val: 5 }, { img: "", val: 2 }, { img: "", val: 1 }] };
    expect(tuxPayment(level).map((m) => m.val)).toEqual([5, 2]);
  });

  it("makes prices that stay in range and can always be paid", () => {
    expect(own.map((a: { id: string }) => a.id).sort()).toEqual(["money", "money_back", "money_back_cents", "money_cents"]);
    for (const a of own) {
      const levels: MoneyLevel[] = a.levels.flatMap((l: { file: string }) => JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data);
      levels.forEach((level, i) => {
        for (let k = 0; k < 40; k++) {
          const store = makeStore(level, a.options.cents, i === 0);
          expect(store.prices).toHaveLength(level.numberOfItem);
          expect(round2(store.prices.reduce((x, y) => x + y, 0))).toBeCloseTo(store.total, 2);
          expect(store.total).toBeLessThanOrEqual(level.maxPrice);
          const amount = target(level, store, a.options.back);
          expect(amount, `${a.id} level ${i + 1}`).toBeGreaterThanOrEqual(0);
          if (a.options.back) expect(sum(tuxPayment(level))).toBeCloseTo(level.paid!, 2);
          if (!a.options.cents && !a.options.back) expect(payable(level.pocket.map((m) => m.val), amount), `${a.id} ${i + 1}: ${amount}`).toBe(true);
          // What the game actually uses is always payable.
          const fair = makePayableStore(level, a.options.cents, a.options.back, i === 0);
          expect(canPay(level.pocket, target(level, fair, a.options.back)), `${a.id} ${i + 1}`).toBe(true);
        }
      });
    }
  }, 30000);
});
