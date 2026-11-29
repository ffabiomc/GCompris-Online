// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markerX, noteTimes, onNote, type RhythmLevel } from "./engine";

const levels: RhythmLevel[] = JSON.parse(readFileSync("public/gcompris/activities/play_rhythm/resource/dataset.json", "utf8")).levels;

describe("play rhythm", () => {
  it("has 9 levels of 3 melodies", () => {
    expect(levels).toHaveLength(9);
    for (const l of levels) expect(l.melodies.length).toBeGreaterThanOrEqual(3);
  });

  it("times the notes with the tempo", () => {
    const t = noteTimes("Treble C4Quarter C4Eighth C4Half", 60);
    expect(t.starts).toEqual([0, 1000, 1500]);
    expect(t.total).toBe(3500);
  });

  it("taps right when the marker is on each note", () => {
    const { starts, total } = noteTimes("Treble C4Quarter C4Eighth C4Half", 90);
    const centers = [75, 125, 175];
    for (let i = 0; i < 3; i++) expect(onNote(markerX(starts[i], starts, total, centers, 250), centers[i], 50)).toBe(true);
    // Halfway between two notes is too late for the first, too early for the second.
    const mid = markerX((starts[0] + starts[1]) / 2 + 50, starts, total, centers, 250);
    expect(onNote(mid, centers[0], 40) || onNote(mid, centers[1], 40)).toBe(false);
    expect(markerX(total + 10, starts, total, centers, 250)).toBe(250);
  });
});
