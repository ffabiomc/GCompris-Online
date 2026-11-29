// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { fromHtml, toHtml } from "./engine";

describe("baby wordprocessor", () => {
  it("opens again what it saves, without markup", () => {
    const blocks = [
      { kind: "h2" as const, text: "Meu <título>" },
      { kind: "p" as const, text: "Linha 1\nLinha 2 & mais" },
    ];
    expect(fromHtml(toHtml(blocks))).toEqual(blocks);
    expect(fromHtml("<body><p onclick='x'>oi<script>alert(1)</script></p></body>")[0].text).toBe("oialert(1)");
  });
});
