// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/tangram/tangram.js and the piece logic of
// Tangram.qml (no DOM). Shared by tangram and baby_tangram. Positions are
// fractions of the square play area; rotations are in degrees.

export interface TanPiece {
  img: string;
  flippable: number | boolean;
  flipping: boolean;
  width: number;
  height: number;
  x: number;
  y: number;
  rotation: number;
  moduloRotation: number;
  initX: number;
  initY: number;
  initRotation: number;
  initFlipping: number | boolean;
}

export interface TanLevel {
  bg: string;
  name: string;
  colorMask: string;
  pieces: TanPiece[];
}

export interface UserPiece {
  x: number;
  y: number;
  rotation: number;
  mirror: boolean;
}

export const initialPieces = (level: TanLevel): UserPiece[] =>
  level.pieces.map((p) => ({ x: p.initX, y: p.initY, rotation: p.initRotation, mirror: Boolean(p.initFlipping) }));

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** getClosest upstream: a dropped piece snaps to a target position nearby. */
export function snap(level: TanLevel, x: number, y: number): [number, number] {
  let best: TanPiece | null = null;
  let bestDist = 1;
  for (const p of level.pieces) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best && bestDist < 0.1 ? [best.x, best.y] : [x, y];
}

/** RotateMouseArea: rotations end on a multiple of 45°. */
export const snapRotation = (r: number) => Math.floor((r + 45 / 2) / 45) * 45;

/** rotationToTans upstream (pieces symmetric by 90° or 180° use a modulo). */
export function normalRotation(p: TanPiece, u: UserPiece): number {
  const mod = p.moduloRotation || 360;
  const r = u.rotation;
  if (p.flipping || !u.mirror) return r >= 0 ? r % mod : (360 + (r % 360)) % mod;
  return r >= 0 ? (r - (mod - 90)) % mod : (360 + (r % 360) - (mod - 90)) % mod;
}

/** check upstream: every target piece has a user piece of the same kind on it. */
export function solved(level: TanLevel, user: UserPiece[]): boolean {
  return level.pieces.every((t) =>
    level.pieces.some((p, j) => {
      const u = user[j];
      return p.img === t.img && Boolean(u.mirror) === Boolean(t.flipping) && dist(t.x, t.y, u.x, u.y) < 0.01 && normalRotation(p, u) === t.rotation;
    }),
  );
}
