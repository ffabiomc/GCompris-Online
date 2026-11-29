// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkDropped, checkResult, computedValue, createBoard, type Board, type Method, type Operation, type VerticalLevel } from "./engine";

/** Fills the carries and the result the way a child would. */
function solve(b: Board): void {
  const sign = b.operation === "addition" ? 1 : -1;
  const top = b.lines[0].digits;
  const last = b.lines[b.lines.length - 1].digits;
  for (let j = 0; j < b.digitCount; j++) {
    const others = b.lines.slice(1).reduce((s, l) => s + computedValue(l.digits[j]), 0);
    let sum = computedValue(top[j]) + sign * others;
    if (b.operation === "addition") {
      if (sum >= 10 && j + 1 < b.digitCount) top[j + 1].carry = Math.floor(sum / 10);
    } else if (sum < 0) {
      const t = Math.ceil(-sum / 10);
      top[j].tens = t;
      sum += 10 * t;
      if (b.method === "regrouping") top[j + 1].carry = -t;
      else last[j + 1].carry = t;
    }
  }
  const digits = String(b.result).split("").reverse();
  b.resultLine.digits.forEach((d, j) => (d.value = j < digits.length ? Number(digits[j]) : -1));
}

function write(b: Board): void {
  for (const l of b.lines) for (const d of l.digits) d.value = d.expected;
}

const kinds: [Operation, Method][] = [
  ["addition", "regrouping"],
  ["subtraction", "regrouping"],
  ["subtraction", "compensation"],
];

describe("vertical operations", () => {
  it("accepts a correctly solved operation, with every level kind", () => {
    for (const [op, method] of kinds)
      for (const nbDigits of [2, 3, 4])
        for (const nbLines of [2, 3, 4])
          for (const withCarry of [false, true])
            for (let k = 0; k < 30; k++) {
              const level: VerticalLevel = { nbSubLevel: 1, nbDigits, nbLines, alreadyLaid: k % 2 === 0, withCarry };
              const b = createBoard(level, op, method);
              expect(b.result).toBeGreaterThanOrEqual(0);
              if (!b.alreadyLaid) {
                // An empty board is right only for "0 + 0" or "0 - 0", which
                // the random draw can give (upstream too).
                const allZero = b.lines.every((l) => l.digits.every((d) => d.expected <= 0));
                expect(checkDropped(structuredClone(b)), b.operationString).toBe(allZero ? "ok" : "error");
                write(b);
                expect(checkDropped(b)).toBe("ok");
              }
              if (!withCarry) {
                // No carry needed at all.
                const copy = structuredClone(b);
                const digits = String(b.result).split("").reverse();
                copy.resultLine.digits.forEach((d, j) => (d.value = j < digits.length ? Number(digits[j]) : -1));
                expect(checkResult(copy), `${b.operationString}`).toBe(true);
              }
              solve(b);
              expect(checkResult(b), `${op} ${method} ${b.operationString}`).toBe(true);
              for (const l of b.lines) for (const d of l.digits) expect(Math.abs(d.carry) <= 3 && d.tens <= 3).toBe(true);
            }
  }, 120000);

  it("refuses wrong results and missing carries", () => {
    const b = createBoard({ nbSubLevel: 1, nbDigits: 2, nbLines: 2, alreadyLaid: true, withCarry: true }, "addition", "regrouping", () => 0.5);
    // 50 + 50
    const digits = (n: number) => String(n).split("").reverse().map(Number);
    const setResult = (n: number) => b.resultLine.digits.forEach((d, j) => (d.value = digits(n)[j] ?? -1));
    setResult(0);
    expect(checkResult(b)).toBe(false);
    setResult(100);
    expect(checkResult(b)).toBe(false); // carry not written
    b.lines[0].digits[2].carry = 1;
    expect(checkResult(b)).toBe(true);
  });

  it("lets the child write an own operation, but not a negative one", () => {
    const b = createBoard({ nbSubLevel: 1, nbDigits: 4, nbLines: 4, alreadyLaid: false, withCarry: true, doItYourself: true }, "subtraction", "regrouping");
    expect(checkDropped(b)).toBe("error");
    b.lines[0].digits[0].value = 3;
    b.lines[1].digits[0].value = 5;
    expect(checkDropped(b)).toBe("negative");
    b.lines[0].digits[1].value = 1;
    expect(checkDropped(b)).toBe("ok");
    expect(b.result).toBe(8);
    expect(b.operationString).toBe("13 - 5");
  });

  it("has the 12 levels of each activity", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    for (const id of ["vertical_addition", "vertical_subtraction", "vertical_subtraction_compensation"]) {
      const a = activities.find((x: { id: string }) => x.id === id);
      expect(a.levels).toHaveLength(12);
    }
  });
});
