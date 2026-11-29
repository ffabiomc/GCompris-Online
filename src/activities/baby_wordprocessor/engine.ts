// SPDX-License-Identifier: GPL-3.0-or-later
// The documents of upstream src/activities/baby_wordprocessor: titles
// (h2), subtitles (h3) and paragraphs, saved as a small HTML file.

export type BlockKind = "h2" | "h3" | "p";

export interface Block {
  kind: BlockKind;
  text: string;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function toHtml(blocks: Block[]): string {
  const body = blocks.map((b) => `<${b.kind}>${escape(b.text).replace(/\n/g, "<br>")}</${b.kind}>`).join("\n");
  return `<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>GCompris</title></head><body>\n${body}\n</body></html>\n`;
}

/** Reads the blocks of a saved file: only their text is kept. */
export function fromHtml(html: string): Block[] {
  const blocks: Block[] = [];
  const body = html.replace(/^[\s\S]*<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
  for (const m of body.matchAll(/<(h2|h3|p|div)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = m[2]
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&");
    const kind = m[1].toLowerCase();
    blocks.push({ kind: kind === "div" ? "p" : (kind as BlockKind), text });
  }
  return blocks;
}
