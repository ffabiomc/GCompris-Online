// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/simplepaint/simplepaint.js: paint the
// squares of a grid; each level has a smaller grid step and another background.

/** colorsSimple (levels 1–9) and colorsAdvanced, as CSS colors; the first one erases. */
export const COLORS_SIMPLE: string[] = [
  "#FFFFFF00",
  "#550000FF",
  "#aa0000FF",
  "#ffaaaaFF",
  "#ffdd55FF",
  "#918a6fFF",
  "#ccff00FF",
  "#e5ff80FF",
  "#330080FF",
  "#9955ffFF",
  "#e9afddFF",
  "#ff2a7fFF",
];

export const COLORS_ADVANCED: string[] = [
  "#FFFFFF00",
  "#550000FF",
  "#800000FF",
  "#aa0000FF",
  "#d40000FF",
  "#ff0000FF",
  "#ff2a2aFF",
  "#ff8080FF",
  "#ffaaaaFF",
  "#ffd5d5FF",
  "#c83737FF",
  "#d35f5fFF",
  "#de8787FF",
  "#aa4400FF",
  "#d45500FF",
  "#ff7f2aFF",
  "#ff9955FF",
  "#ffccaaFF",
  "#aa8800FF",
  "#ffcc00FF",
  "#ffdd55FF",
  "#ffe680FF",
  "#c8ab37FF",
  "#d3bc5fFF",
  "#918a6fFF",
  "#aca793FF",
  "#aad400FF",
  "#ccff00FF",
  "#e5ff80FF",
  "#f6ffd5FF",
  "#00d455FF",
  "#80ffb3FF",
  "#00ffccFF",
  "#80ffe6FF",
  "#2ad4ffFF",
  "#aaeeffFF",
  "#0066ffFF",
  "#5555ffFF",
  "#87aadeFF",
  "#80b3ffFF",
  "#0000ffFF",
  "#330080FF",
  "#9955ffFF",
  "#dd55ffFF",
  "#ff2ad4FF",
  "#e9afddFF",
  "#ff2a7fFF",
  "#ff80b2FF",
  "#d35f8dFF",
];

/** The background of each level. */
export const BACKGROUNDS: string[] = [
  "activities/menu/resource/background.svg",
  "activities/colors/resource/background.svg",
  "activities/wordsgame/resource/background.svg",
  "activities/sudoku/resource/background.svg",
  "activities/mosaic/resource/background.svg",
  "activities/algebra_by/resource/background.svg",
  "activities/scalesboard/resource/background.svg",
  "activities/redraw/resource/background.svg",
  "activities/color_mix/resource/background.svg",
  "activities/missing-letter/resource/background.svg",
  "activities/enumerate/resource/background.svg",
  "activities/football/resource/background.svg",
  "activities/hanoi_real/resource/background.svg",
  "activities/gravity/resource/background.svg",
  "activities/instruments/resource/background.svg",
  "activities/gletters/resource/background.svg",
  "activities/braille_alphabets/resource/background.svg",
  "activities/followline/resource/background.svg",
  "activities/bargame/resource/background.svg",
  "activities/menu/resource/background.svg",
  "activities/smallnumbers2/resource/background.svg",
  "activities/align4_2players/resource/background.svg",
  "activities/smallnumbers/resource/background.svg",
  "activities/magic-hat-minus/resource/background.svg",
  "activities/tic_tac_toe/resource/background.svg",
  "activities/click_on_letter/resource/background.svg",
  "activities/fifteen/resource/background.svg",
  "activities/crane/resource/background.svg",
  "activities/hangman/resource/background.svg",
  "activities/land_safe/resource/background.svg",
  "activities/target/resource/target_background.svg",
];

export const colorsFor = (level: number) => (level + 1 < 10 ? COLORS_SIMPLE : COLORS_ADVANCED);

/** initLevel: the grid for the paint area; the squares get smaller at each level. */
export function gridFor(level: number, width: number, height: number): { nbX: number; nbY: number; size: number } {
  const initial = Math.min(width, height) / (20 + level);
  const nbX = Math.max(1, Math.floor(width / initial));
  const nbY = Math.max(1, Math.floor(height / initial));
  return { nbX, nbY, size: Math.floor(Math.min(width / nbX, height / nbY)) };
}
