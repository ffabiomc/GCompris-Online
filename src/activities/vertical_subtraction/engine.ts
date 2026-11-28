// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/vertical_subtraction/subtraction.js,
// MathNumber.qml and MathDigit.qml (no DOM). Shared by vertical_addition,
// vertical_subtraction and vertical_subtraction_compensation.

export type Operation = "addition" | "subtraction";
/** Regrouping: borrow from the first line; compensation: add to both lines. */
export type Method = "regrouping" | "compensation";

export interface VerticalLevel {
  nbSubLevel: number;
  nbDigits: number;
  nbLines: number;
  alreadyLaid: boolean;
  withCarry: boolean;
  doItYourself?: boolean;
}

export interface Digit {
  /** -1 = empty. */
  value: number;
  /** -1 = no digit (left of the number). */
  expected: number;
  hasTens: boolean;
  hasCarry: boolean;
  /** The child writes this digit. */
  droppable: boolean;
  /** Highest column of additions: only the result may use it. */
  restricted: boolean;
  /** Borrowed tens (regrouping, first line), 0-3. */
  tens: number;
  /** Carry mark, -3..+3. */
  carry: number;
}

export interface Line {
  operator: string;
  /** digits[0] = units. */
  digits: Digit[];
}

export interface Board {
  operation: Operation;
  method: Method;
  withCarry: boolean;
  alreadyLaid: boolean;
  doItYourself: boolean;
  digitCount: number;
  lines: Line[];
  resultLine: Line;
  result: number;
  /** "12 + 34" */
  operationString: string;
}

const randInt = (max: number, rand: () => number) => Math.floor(rand() * max);

export function countDigits(x: number): number {
  return Math.max(Math.floor(Math.log10(Math.abs(x))), 0) + 1;
}

/** Biased digit sums so that "no carry" columns are not mostly small. */
function distributedRandom(nbLines: number, rand: () => number): number {
  const distribution: Record<number, { count: number; distrib: number[] }> = {
    2: { count: 45, distrib: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
    3: { count: 165, distrib: [1, 3, 6, 10, 15, 21, 28, 36, 45] },
    4: { count: 495, distrib: [1, 4, 10, 20, 35, 56, 84, 120, 165] },
  };
  const d = distribution[nbLines];
  const r = randInt(d.count, rand);
  let idx = 0;
  let sum = 0;
  while (r > sum) {
    sum += d.distrib[idx];
    idx++;
  }
  return idx;
}

function valuesToOperation(values: number[], operation: Operation): void {
  if (operation === "subtraction") {
    // The first number is the sum of the others plus a random number: the
    // result is never negative (and with no carry, no column borrows).
    for (let i = 1; i < values.length; i++) values[0] += values[i];
  } else values.sort((a, b) => b - a);
}

export function generateValues(level: VerticalLevel, operation: Operation, rand: () => number = Math.random): number[] {
  const values: number[] = [];
  if (level.withCarry || level.doItYourself) {
    for (let i = 0; i < level.nbLines; i++) values.push(level.doItYourself ? -1 : randInt(10 ** level.nbDigits, rand));
  } else {
    const text = Array<string>(level.nbLines).fill("");
    for (let i = 0; i < level.nbDigits; i++) {
      let sum = distributedRandom(level.nbLines, rand);
      for (let j = 0; j < level.nbLines; j++) {
        const digit = j !== level.nbLines - 1 ? randInt(sum, rand) : sum;
        text[j] = String(digit) + text[j];
        sum -= digit;
      }
    }
    for (const t of text) values.push(Number(t));
  }
  valuesToOperation(values, operation);
  return values;
}

function buildDigits(n: number, digitCount: number, opts: { tens: boolean; carry: boolean; droppable: boolean; restrictHighest: boolean; method: Method }): Digit[] {
  const digits: Digit[] = [];
  let aNumber = n;
  for (let idx = 0; idx < digitCount; idx++) {
    const remainder = aNumber % 10;
    aNumber = Math.floor(aNumber / 10);
    const expected = aNumber <= 0 && remainder <= 0 && idx !== 0 ? -1 : remainder;
    digits.push({
      expected,
      value: opts.droppable ? -1 : expected,
      hasTens: opts.tens,
      hasCarry: idx === 0 ? false : opts.method === "regrouping" ? opts.tens : opts.carry,
      droppable: opts.droppable,
      restricted: opts.restrictHighest && idx === digitCount - 1,
      tens: 0,
      carry: 0,
    });
  }
  return digits;
}

export function createBoard(level: VerticalLevel, operation: Operation, method: Method, rand: () => number = Math.random): Board {
  const doItYourself = Boolean(level.doItYourself);
  const withCarry = doItYourself || level.withCarry;
  const alreadyLaid = !doItYourself && level.alreadyLaid;
  const values = generateValues(level, operation, rand);
  let digitCount = Math.max(level.nbDigits, ...values.map(countDigits));
  const extraColumn = operation === "addition" && withCarry;
  if (extraColumn) digitCount++;
  const op = operation === "addition" ? "+" : "-";
  const lines = values.map((v, i) => ({
    operator: op,
    digits: buildDigits(v, digitCount, {
      tens: i === 0,
      carry: i === values.length - 1,
      droppable: !alreadyLaid,
      restrictHighest: extraColumn,
      method,
    }),
  }));
  const result = values.slice(1).reduce((r, v) => (op === "+" ? r + v : r - v), values[0]);
  return {
    operation,
    method,
    withCarry,
    alreadyLaid,
    doItYourself,
    digitCount,
    lines,
    resultLine: { operator: "", digits: buildDigits(0, digitCount, { tens: false, carry: false, droppable: true, restrictHighest: false, method }) },
    result,
    operationString: values.map((v, i) => (i ? ` ${op} ${v}` : String(v))).join(""),
  };
}

export function computedValue(d: Digit): number {
  return (d.value === -1 ? 0 : d.value) + 10 * d.tens + d.carry;
}

/** Are the tens / carry marks of this digit usable now? */
export function tensVisible(b: Board, d: Digit): boolean {
  return !d.droppable && d.hasTens && b.operation !== "addition" && b.withCarry;
}

export function carryVisible(b: Board, d: Digit): boolean {
  return !d.droppable && d.hasCarry && b.withCarry;
}

/** Choices of the small pad, top to bottom (MathDigit.qml). */
export function tensChoices(): number[] {
  return [3, 2, 1, 0];
}

export function carryChoices(b: Board, d: Digit): number[] {
  const down = b.operation === "subtraction" && d.hasTens;
  return down ? [0, -1, -2, -3] : [3, 2, 1, 0];
}

/** No empty digit between written digits. */
function noHole(line: Line): boolean {
  let finished = false;
  for (const d of line.digits) {
    if (d.value === -1) finished = true;
    else if (finished) return false;
  }
  return true;
}

function lineValue(line: Line): number {
  let s = "";
  for (const d of line.digits) if (d.expected !== -1) s = String(d.expected) + s;
  return s === "" ? 0 : Number(s);
}

export type DroppedCheck = "ok" | "error" | "negative";

/** "Ready" button: the numbers are written (checkDropped upstream). */
export function checkDropped(b: Board): DroppedCheck {
  let ok = true;
  if (b.doItYourself) {
    const filled = b.lines.filter((l) => l.digits.some((d) => d.value !== -1)).length;
    for (const l of b.lines) for (const d of l.digits) d.expected = d.value;
    if (filled < 2) return "error";
    ok = b.lines.every(noHole);
    if (ok) {
      // Lines left empty count as 0.
      const values = b.lines.map(lineValue);
      b.result = values.slice(1).reduce((r, v) => (b.operation === "addition" ? r + v : r - v), values[0]);
      b.operationString = b.lines
        .map((l, i) => (l.digits.some((d) => d.value !== -1) ? (i ? ` ${l.operator} ${values[i]}` : String(values[i])) : ""))
        .join("");
      if (b.result < 0) return "negative";
    }
  } else {
    ok = b.lines.every(noHole);
    // Upstream only compares the non-zero digits; zeros are then filled in.
    for (const l of b.lines) for (const d of l.digits) if (d.expected > 0 && d.expected !== d.value) ok = false;
  }
  if (!ok) return "error";
  for (const l of b.lines)
    for (const d of l.digits) {
      d.droppable = false;
      d.value = d.expected;
    }
  return "ok";
}

/**
 * OK button: each column of the result must match the column's digits with
 * their tens and carry marks (checkResult upstream), and, unlike upstream,
 * the number must also be the right result: upstream compares each column
 * modulo 10 only, so 15 + 17 = 22 was accepted without the carry.
 */
export function checkResult(b: Board): boolean {
  const sums = b.lines[0].digits.map(computedValue);
  for (const l of b.lines.slice(1))
    l.digits.forEach((d, j) => {
      sums[j] += (b.operation === "addition" ? 1 : -1) * computedValue(d);
    });
  let ok = true;
  let zeros = true;
  let written = "";
  b.resultLine.digits.forEach((d, j) => {
    // Once a result digit is left empty, the higher ones must be empty too.
    ok = ok && sums[j] % 10 === computedValue(d) && (zeros || d.value === -1);
    if (d.value === -1) zeros = false;
    else written = String(d.value) + written;
  });
  return ok && Number(written || "0") === b.result;
}
