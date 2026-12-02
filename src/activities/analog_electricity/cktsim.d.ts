// Types of the parts of cktsim.js used by the activity.
export interface CktCircuit {
  GCWarning: string;
  GCCurrentResults: number[];
  load_netlist(netlist: unknown[]): void;
  dc(): Record<string, number> | undefined;
}
export const cktsim: { Circuit: new () => CktCircuit };
export function setTranslate(f: (s: string) => string): void;
