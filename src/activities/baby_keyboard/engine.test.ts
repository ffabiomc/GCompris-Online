// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { keyAction, ROWS } from "./engine";

describe("baby keyboard", () => {
  it("shows characters and clicks for the other keys", () => {
    expect(keyAction("a")).toBe("char");
    expect(keyAction("ç")).toBe("char");
    expect(keyAction("Enter")).toBe("click");
    expect(keyAction("⌫")).toBe("click");
    expect(keyAction(" ")).toBe("click");
    expect(keyAction("Tab")).toBeNull();
  });

  it("has the 36 characters of the virtual keyboard", () => {
    expect(ROWS.flat().filter((k) => keyAction(k) === "char")).toHaveLength(36);
  });
});
