// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/baby_wordprocessor/BabyWordprocessor.qml:
// write freely, make the current line a title, a subtitle or a paragraph,
// save the text (downloaded as an HTML file) and load it again.

import "./baby_wordprocessor.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { soundFilenameForChar } from "../../core/voices";
import { fromHtml, toHtml, type Block, type BlockKind } from "./engine";

export const babyWordprocessorEngine: Engine = {
  settings: () => [{ type: "toggle", key: "audio", label: "bwAudio", default: 0 }],
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("baby-wordprocessor");
    const button = (label: string, cls = "") => el("button", { type: "button", className: `bw-button ${cls}`, textContent: ctx.t(label) });
    const title = button("bwTitle", "h2");
    const subtitle = button("bwSubtitle", "h3");
    const paragraph = button("bwParagraph");
    const load = button("bwLoad");
    const save = button("bwSave");
    const edit = el("div", { className: "bw-edit" });
    edit.contentEditable = "true";
    edit.spellcheck = false;
    const file = el("input", { type: "file", accept: ".html,.htm,text/html" });
    file.hidden = true;
    root.append(el("div", { className: "bw-controls" }, title, subtitle, paragraph, el("span", { className: "bw-space" }), load, save), el("div", { className: "bw-page" }, edit), file);

    function reset() {
      edit.replaceChildren(el("p", {}, el("br")));
    }

    /** formatLineWith: the block of the cursor becomes h2, h3 or p. */
    function format(kind: BlockKind) {
      edit.focus();
      document.execCommand("formatBlock", false, kind);
    }
    for (const [b, k] of [
      [title, "h2"],
      [subtitle, "h3"],
      [paragraph, "p"],
    ] as const) {
      b.addEventListener("pointerdown", (e) => e.preventDefault());
      b.addEventListener("click", () => format(k));
    }

    function blocks(): Block[] {
      const out: Block[] = [];
      for (const n of edit.childNodes) {
        const tag = n.nodeName.toLowerCase();
        const kind: BlockKind = tag === "h2" || tag === "h3" ? tag : "p";
        out.push({ kind, text: (n as HTMLElement).innerText ?? n.textContent ?? "" });
      }
      return out;
    }

    save.addEventListener("click", () => {
      const a = el("a", { href: URL.createObjectURL(new Blob([toHtml(blocks())], { type: "text/html" })), download: "GCompris.html" });
      document.body.append(a);
      a.click();
      a.remove();
    });
    load.addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      file.value = "";
      if (!f) return;
      const bs = fromHtml(await f.text());
      edit.replaceChildren(
        ...bs.map((b) => {
          const node = el(b.kind);
          b.text.split("\n").forEach((line, i) => {
            if (i) node.append(el("br"));
            node.append(line);
          });
          if (!b.text) node.append(el("br"));
          return node;
        }),
      );
      if (!bs.length) reset();
    });

    edit.addEventListener("beforeinput", (e) => {
      if (!ctx.settings.audio || e.inputType !== "insertText" || !e.data) return;
      const c = [...e.data].at(-1)!;
      if (c.trim()) ctx.voices.play(`alphabet/${soundFilenameForChar(c.toLowerCase())}`, c);
    });
    // Pasted text stays plain.
    edit.addEventListener("paste", (e) => {
      e.preventDefault();
      document.execCommand("insertText", false, e.clipboardData?.getData("text/plain") ?? "");
    });

    return {
      levelCount: 1,
      setLevel() {
        reset();
        edit.focus();
      },
      destroy() {},
    };
  },
};
