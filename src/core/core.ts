// SPDX-License-Identifier: GPL-3.0-or-later
// Port of the helpers in upstream src/core/core.js.

export function getNextLevel(current: number, count: number): number {
  const level = current + 1;
  return level >= count ? 0 : level;
}

export function getPreviousLevel(current: number, count: number): number {
  const level = current - 1;
  return level < 0 ? count - 1 : level;
}

export function shuffle<T>(items: T[], rand: () => number = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
