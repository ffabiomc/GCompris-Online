// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/play_rhythm/play_rhythm.js and the pulse
// marker of MultipleStaff.qml: tap the drum when the marker is on the notes.

import { noteDuration, parseMelody } from "../../core/music";

export interface RhythmLevel {
  pulseMarkerVisible: boolean;
  metronomeVisible: boolean;
  melodies: string[];
}

/** The start time (ms) of each note of a melody, and the total. */
export function noteTimes(melody: string, bpm: number): { starts: number[]; total: number } {
  const starts: number[] = [];
  let t = 0;
  for (const n of parseMelody(melody).notes) {
    starts.push(t);
    t += noteDuration(n.type === "Rest" ? n.name : n.type, bpm);
  }
  return { starts, total: t };
}

/**
 * pulseMarker: from the center of a note to the center of the next one
 * during the note, then to the end of the staff.
 */
export function markerX(t: number, starts: number[], total: number, centers: number[], end: number): number {
  if (!starts.length) return 0;
  if (t <= 0) return centers[0];
  for (let i = 0; i < starts.length; i++) {
    const t1 = i + 1 < starts.length ? starts[i + 1] : total;
    if (t < t1) {
      const x1 = i + 1 < centers.length ? centers[i + 1] : end;
      return centers[i] + ((x1 - centers[i]) * (t - starts[i])) / (t1 - starts[i]);
    }
  }
  return end;
}

/** checkAnswer: the marker is over the note (its place on the staff). */
export const onNote = (x: number, center: number, width: number) => x >= center - width / 2 && x <= center + width / 2;
