// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/programmingMaze (programmingMaze.js
// and resource/instructions/*.qml): running the main function, with its
// calls to the procedure or its loop, as a trace of Tux's steps that ends
// on the fish or on a dead end.

export const MOVE_FORWARD = "move-forward";
export const TURN_LEFT = "turn-left";
export const TURN_RIGHT = "turn-right";
export const CALL_PROCEDURE = "call-procedure";
export const EXECUTE_LOOPS = "execute-loop";
export type Instruction = typeof MOVE_FORWARD | typeof TURN_LEFT | typeof TURN_RIGHT | typeof CALL_PROCEDURE | typeof EXECUTE_LOOPS;

export interface MazeLevel {
  map: { x: number; y: number }[];
  fish: { x: number; y: number };
  instructions: Instruction[];
  maxNumberOfInstructions: number;
}

export const MIN_LOOPS = 1;
export const MAX_LOOPS = 9;

export interface Step {
  /** where the instruction is shown */
  area: "main" | "sub";
  index: number;
  /** "move" goes one tile forward; "turn" changes the heading by ±90° */
  kind: "move" | "turn";
  x: number;
  y: number;
  /** heading in degrees, upstream's way: east 270, north (up) 180 */
  angle: number;
  /** the main function's instruction being run (for highlighting the call) */
  mainIndex: number;
}

export interface Trace {
  steps: Step[];
  result: "win" | "dead";
}

const vector = (angle: number) => {
  const a = ((angle % 360) + 360) % 360;
  return a === 270 ? [1, 0] : a === 90 ? [-1, 0] : a === 180 ? [0, -1] : [0, 1];
};

/** runCode: executes the code, stopping on the fish or at the first dead end. */
export function run(level: MazeLevel, main: Instruction[], sub: Instruction[], loops = 1): Trace {
  const start = level.map[0];
  let x = start.x;
  let y = start.y;
  let angle = 270;
  const steps: Step[] = [];
  const onMap = (px: number, py: number) => level.map.some((t) => t.x === px && t.y === py);
  const atFish = () => x === level.fish.x && y === level.fish.y;

  /** One primitive: false on a dead end. */
  const exec = (ins: Instruction, area: "main" | "sub", index: number, mainIndex: number): boolean => {
    if (ins === MOVE_FORWARD) {
      const [dx, dy] = vector(angle);
      if (!onMap(x + dx, y + dy)) return false;
      x += dx;
      y += dy;
      steps.push({ area, index, kind: "move", x, y, angle, mainIndex });
    } else {
      angle += ins === TURN_LEFT ? -90 : 90;
      steps.push({ area, index, kind: "turn", x, y, angle, mainIndex });
    }
    return true;
  };

  if (!main.length) return { steps, result: "dead" };
  for (let i = 0; i < main.length; i++) {
    const ins = main[i];
    if (ins === CALL_PROCEDURE || ins === EXECUTE_LOOPS) {
      const times = ins === EXECUTE_LOOPS ? loops : 1;
      for (let t = 0; t < times; t++)
        for (let j = 0; j < sub.length; j++) {
          if (!exec(sub[j], "sub", j, i)) return { steps, result: "dead" };
          if (atFish()) return { steps, result: "win" };
        }
    } else {
      if (!exec(ins, "main", i, i)) return { steps, result: "dead" };
      if (atFish()) return { steps, result: "win" };
    }
  }
  return { steps, result: "dead" };
}

/** Grid size covering every level's tiles. */
export function gridSize(levels: MazeLevel[]) {
  let cols = 0;
  let rows = 0;
  for (const l of levels)
    for (const t of l.map) {
      cols = Math.max(cols, t.x + 1);
      rows = Math.max(rows, t.y + 1);
    }
  return { cols, rows };
}
