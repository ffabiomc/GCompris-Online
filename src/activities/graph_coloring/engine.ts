// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/graph-coloring/graph-coloring.js: colour
// every node so that linked nodes never share a colour.

import type { Graph } from "./data";

export const COLORS = ["#2760B5", "#8EEB76", "#E65B48", "#ECA06F", "#E31BE3", "#E8EF48", "#BBB082", "#42B324", "#881744"];
export const SYMBOLS = ["star", "triangle", "heart", "hexagon", "diamond", "star_simple", "cross", "ring", "circle"];

/** checkAdjacent: nodes and edges in conflict. */
export function errors(g: Graph, colors: number[]): { nodes: Set<number>; edges: Set<number> } {
  const nodes = new Set<number>();
  const edges = new Set<number>();
  g.edgeList.forEach(([a, b], i) => {
    if (colors[a] !== -1 && colors[a] === colors[b]) {
      nodes.add(a);
      nodes.add(b);
      edges.add(i);
    }
  });
  return { nodes, edges };
}

/** checkGuess: all coloured, no conflict. */
export function solved(g: Graph, colors: number[]): boolean {
  return !colors.includes(-1) && errors(g, colors).edges.size === 0;
}
