// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/leftright/leftright.js: is it a left or a
// right hand (seen from the back or the palm, rotated)?

import { shuffle } from "../../core/core";

const HANDS = ["main_droite_dessus_0.webp", "main_droite_paume_0.webp", "main_gauche_dessus_0.webp", "main_gauche_paume_0.webp"];
const FISTS = ["poing_droit_dessus_0.webp", "poing_droit_paume_0.webp", "poing_gauche_dessus_0.webp", "poing_gauche_paume_0.webp"];

export const LEVELS = [
  { images: HANDS, rotations: [-90] },
  { images: HANDS, rotations: [0, 180] },
  { images: HANDS, rotations: [90] },
  { images: FISTS, rotations: [-90] },
  { images: FISTS, rotations: [0, 180] },
  { images: FISTS, rotations: [90] },
];

export interface Hand {
  image: string;
  rotation: number;
}

export function levelHands(i: number, rnd: () => number = Math.random): Hand[] {
  const l = LEVELS[i];
  return shuffle(
    l.images.flatMap((image) => l.rotations.map((rotation) => ({ image, rotation }))),
    rnd,
  );
}

export const isLeft = (h: Hand) => h.image.includes("gauche");
