import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Board, keyTilt, START, type LevelDef } from "./engine";

const levels: LevelDef[] = JSON.parse(readFileSync("public/gcompris/activities/balancebox/resource/levels-default.json", "utf8"));

const level = (rows: string[]): LevelDef => ({
  level: 1,
  targets: [7],
  map: rows.map((r) => r.split(" ").map((c) => `0x${c}`)),
});

describe("balancebox", () => {
  it("builds the 23 built-in levels, each with a ball and a door", () => {
    expect(levels.length).toBe(23);
    for (const l of levels) {
      const b = new Board(l, 700);
      expect(b.goal).not.toBeNull();
      expect(l.map.flat().some((c) => parseInt(c, 16) & START)).toBe(true);
      expect(b.contacts.length).toBe(l.targets.length);
    }
  });

  it("rolls with the tilt, stops on walls, and falls in holes", () => {
    // start, empty, hole on one row
    const b = new Board(level(["0010 0000 0040", "0000 0000 0000", "0000 0000 0020"]), 300);
    for (let i = 0; i < 300 && !b.finished; i++) b.step(20, 0, 5);
    expect(b.finished).toBe("lost");
    // tilted up and left, the ball stays in its corner, inside the box
    const c = new Board(level(["0010 0000 0000", "0000 0000 0000", "0000 0000 0020"]), 300);
    for (let i = 0; i < 200; i++) c.step(20, -5, -5);
    expect(c.ball.x).toBeGreaterThanOrEqual(c.wall / 2 - 0.01);
    expect(c.ball.y).toBeGreaterThanOrEqual(c.wall / 2 - 0.01);
    expect(c.finished).toBeNull();
  });

  it("opens the door after the contacts, in order", () => {
    // ball, contact #1 then door along the top row
    const b = new Board(level(["0010 0180 0020", "0000 0000 0000", "0000 0000 0000"]), 300);
    expect(b.goalUnlocked).toBe(false);
    const ev: string[] = [];
    for (let i = 0; i < 400 && !b.finished; i++) ev.push(...b.step(20, -2, 5));
    expect(ev).toContain("unlocked");
    expect(b.finished).toBe("won");
    expect(b.contacts[0].label).toBe(7);
  });

  it("tilts with the keys and comes back to level", () => {
    let t = { x: 0, y: 0 };
    for (let i = 0; i < 20; i++) t = keyTilt(t, "ArrowRight");
    expect(t.y).toBe(5);
    for (let i = 0; i < 4; i++) t = keyTilt(t, null);
    expect(t.y).toBe(3);
  });
});
