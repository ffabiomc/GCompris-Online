// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/clickgame/clickgame.js and the movement
// logic of Fish.qml (no DOM here).

export interface FishSprite {
  imgName: string;
  nbFrame: number;
  width: number; // size of one frame, in upstream pixels
  height: number;
}

export const FISHES: FishSprite[] = [
  { imgName: "blueking2.webp", nbFrame: 2, width: 118, height: 76 },
  { imgName: "butfish.webp", nbFrame: 2, width: 98, height: 82 },
  { imgName: "cichlid1.webp", nbFrame: 2, width: 63, height: 37 },
  { imgName: "cichlid4.webp", nbFrame: 2, width: 75, height: 44 },
  { imgName: "collaris.webp", nbFrame: 2, width: 62, height: 50 },
  { imgName: "discus2.webp", nbFrame: 2, width: 100, height: 100 },
  { imgName: "discus3.webp", nbFrame: 2, width: 63, height: 57 },
  { imgName: "f00.webp", nbFrame: 2, width: 66, height: 59 },
  { imgName: "f01.webp", nbFrame: 2, width: 63, height: 50 },
  { imgName: "f02.webp", nbFrame: 2, width: 73, height: 44 },
  { imgName: "f03.webp", nbFrame: 2, width: 85, height: 52 },
  { imgName: "f04.webp", nbFrame: 2, width: 95, height: 62 },
  { imgName: "f05.webp", nbFrame: 2, width: 92, height: 49 },
  { imgName: "f06.webp", nbFrame: 2, width: 95, height: 44 },
  { imgName: "f07.webp", nbFrame: 2, width: 84, height: 75 },
  { imgName: "f08.webp", nbFrame: 2, width: 93, height: 70 },
  { imgName: "f09.webp", nbFrame: 2, width: 110, height: 86 },
  { imgName: "f10.webp", nbFrame: 2, width: 99, height: 60 },
  { imgName: "f11.webp", nbFrame: 2, width: 118, height: 42 },
  { imgName: "f12.webp", nbFrame: 2, width: 102, height: 35 },
  { imgName: "f13.webp", nbFrame: 2, width: 118, height: 73 },
  { imgName: "manta.webp", nbFrame: 2, width: 266, height: 91 },
  { imgName: "newf1.webp", nbFrame: 2, width: 118, height: 81 },
  { imgName: "QueenAngel.webp", nbFrame: 2, width: 80, height: 54 },
  { imgName: "shark1.webp", nbFrame: 2, width: 189, height: 53 },
  { imgName: "six_barred.webp", nbFrame: 2, width: 78, height: 63 },
  { imgName: "teeth.webp", nbFrame: 8, width: 64, height: 64 },
];

export const LEVELS = [
  { nbFish: 5, minDuration: 2000 },
  { nbFish: 7, minDuration: 1500 },
  { nbFish: 10, minDuration: 1000 },
  { nbFish: 12, minDuration: 800 },
  { nbFish: 15, minDuration: 600 },
  { nbFish: 18, minDuration: 400 },
];

/** Upstream moves fishes every 10 ms by xSpeed/ySpeed pixels. */
const TICK_MS = 10;

export interface Bounds {
  width: number;
  minY: number; // below the score
  bottom: number; // top of the bar
}

export interface Fish {
  sprite: FishSprite;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Pixels per upstream tick (10 ms). */
  xSpeed: number;
  ySpeed: number;
  /** Swimming left (Fish.qml rotates the sprite 180° around Y). */
  flipped: boolean;
  alive: boolean;
}

export function createFish(level: number, bounds: Bounds, ratio: number, rand: () => number = Math.random): Fish {
  const { minDuration } = LEVELS[level];
  const sprite = FISHES[Math.floor(rand() * FISHES.length)];
  const width = sprite.width * 1.1 * ratio;
  const height = sprite.height * 1.1 * ratio;
  const maxY = Math.max(bounds.minY, bounds.bottom - height);
  const maxX = Math.max(0, bounds.width - width);
  // Screen height is not part of Bounds; the vertical speed uses the same
  // formula as upstream with the swimming area height.
  const areaHeight = bounds.bottom;
  return {
    sprite,
    width,
    height,
    x: rand() * (maxX + 1),
    y: bounds.minY + rand() * (maxY - bounds.minY + 1),
    xSpeed: (bounds.width + width) / (minDuration + Math.floor(rand() * 500)),
    ySpeed: (areaHeight + height) / (minDuration * 2 + Math.floor(rand() * 500)),
    flipped: false,
    alive: true,
  };
}

/** Moves a fish by `elapsedMs`, bouncing like Fish.qml's onAnimTrigger. */
export function stepFish(f: Fish, elapsedMs: number, bounds: Bounds, vertical: boolean): void {
  const ticks = elapsedMs / TICK_MS;
  const minX = -1.2 * f.width;
  const maxX = bounds.width + 0.2 * f.width;
  const minY = bounds.minY;
  const maxY = Math.max(minY, bounds.bottom - f.height);

  if (f.x >= maxX) {
    f.flipped = true;
    f.xSpeed = -Math.abs(f.xSpeed);
    f.x = maxX;
  } else if (f.x <= minX) {
    f.flipped = false;
    f.xSpeed = Math.abs(f.xSpeed);
    f.x = minX;
  }
  if (f.y >= maxY) {
    f.ySpeed = -Math.abs(f.ySpeed);
    f.y = maxY;
  } else if (f.y <= minY) {
    f.ySpeed = Math.abs(f.ySpeed);
    f.y = minY;
  }
  if (vertical) f.y += f.ySpeed * ticks;
  f.x += f.xSpeed * ticks;
}
