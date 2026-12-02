import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CALL_PROCEDURE, EXECUTE_LOOPS, gridSize, MOVE_FORWARD as F, run, TURN_LEFT as L, TURN_RIGHT as R, type Instruction, type MazeLevel } from "./engine";

const levels: MazeLevel[] = [1, 2, 3].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/programmingMaze/levels/${i}.json`, "utf8")).data);

/** Breadth-first search for a main-only program within the limit. */
function solvable(l: MazeLevel): boolean {
  const prims: Instruction[] = [F, L, R];
  let frontier: Instruction[][] = [[]];
  for (let n = 1; n <= Math.min(l.maxNumberOfInstructions, 14); n++) {
    const next: Instruction[][] = [];
    for (const p of frontier)
      for (const i of prims) {
        const prog = [...p, i];
        const t = run(l, prog, []);
        if (t.result === "win") return true;
        // keep programs that did not hit a dead end before their last step
        if (t.steps.length === prog.length && !(i !== F && p.length && p[p.length - 1] !== F && p[p.length - 1] !== i)) next.push(prog);
      }
    frontier = next;
  }
  return false;
}

describe("programmingMaze", () => {
  it("has 15 levels on a 5 × 4 grid", () => {
    expect(levels.length).toBe(15);
    expect(gridSize(levels)).toEqual({ cols: 5, rows: 4 });
  });

  it("walks to the fish, or stops at a dead end", () => {
    const l = levels[0];
    expect(run(l, [F, F], []).result).toBe("win");
    expect(run(l, [F], []).result).toBe("dead");
    expect(run(l, [L, F], []).result).toBe("dead");
    expect(run(l, [], []).result).toBe("dead");
    const t = run(levels[1], [F, L, F, F, R, F], []);
    expect(t.result).toBe("win");
    expect(t.steps.map((s) => s.angle)).toEqual([270, 180, 180, 180, 270, 270]);
  });

  it("calls the procedure and repeats the loop", () => {
    const proc = levels.find((l) => l.instructions.includes(CALL_PROCEDURE))!;
    const loop = levels.find((l) => l.instructions.includes(EXECUTE_LOOPS))!;
    const loopTrace = run(loop, [L, EXECUTE_LOOPS, R, EXECUTE_LOOPS], [F], 2);
    expect(loopTrace.result).toBe("win");
    expect(loopTrace.steps.filter((s) => s.area === "sub").length).toBe(4);
    expect(run(proc, [CALL_PROCEDURE], []).result).toBe("dead");
  });

  it("can solve the main-function levels within their limit", () => {
    for (const l of levels.filter((x) => x.instructions.length === 3)) expect(solvable(l)).toBe(true);
  });
});
