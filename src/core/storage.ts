// SPDX-License-Identifier: GPL-3.0-or-later
// Small localStorage wrapper. Storage can be unavailable (private mode,
// sandboxed iframes), so every access is guarded and falls back to memory.

const memory = new Map<string, string>();
const PREFIX = "gcompris-online:";

export function load<T>(key: string, fallback: T): T {
  let raw: string | null | undefined;
  try {
    raw = localStorage.getItem(PREFIX + key);
  } catch {
    raw = memory.get(key);
  }
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    localStorage.setItem(PREFIX + key, raw);
  } catch {
    /* memory only */
  }
}
