// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/gletters/Gletters.qml, FallingWord.qml,
// FallingImage.qml, FallingDomino.qml and the on-screen VirtualKeyboard.

import "./gletters.css";
import { el } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import { soundFilenameForChar, voicesLocale } from "../../core/voices";
import type { ActivityContext, Engine, LevelFile, Setting } from "../../core/types";
import { datasetItems, dominoValues, keyboardRows, ROMANS, speeds, Typing, WordQueue, type GlettersMode, type WordLevel } from "./engine";

const DOMINO = { DOT: 1, NUMBER: 2, ROMAN: 3, IMAGE: 4 } as const;
/** Pip positions (column, row on a 3 × 3 grid) for 0 to 9 dots. */
const PIPS: [number, number][][] = [
  [],
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
];

interface Falling {
  typing: Typing;
  node: HTMLElement;
  anim: Animation;
}

export const glettersEngine: Engine = {
  settings: (info) => {
    const list: Setting[] = [];
    if (info.options.falling === "domino") {
      list.push({
        type: "choice",
        key: "domino",
        label: "dominoRepresentation",
        default: DOMINO.DOT,
        choices: [
          { value: DOMINO.DOT, label: "dots" },
          { value: DOMINO.NUMBER, label: "arabicNumbers" },
          { value: DOMINO.ROMAN, label: "romanNumbers" },
          { value: DOMINO.IMAGE, label: "images" },
        ],
      });
    }
    if (!info.options.falling) list.push({ type: "toggle", key: "uppercase", label: "uppercaseOnly", default: 0 });
    list.push({ type: "range", key: "speed", label: "speed", min: 1, max: 10, default: 10 });
    return list;
  },

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = ctx.info.options.mode as GlettersMode;
    const falling = ctx.info.options.falling as "dice" | "domino" | undefined;
    const useDataset = levelFiles.length > 0;
    let levels: WordLevel[] = levelFiles.flatMap((f) => f.data as WordLevel[]);

    const root = ctx.root;
    root.classList.add("gletters");
    const bg = String(ctx.info.options.background ?? `${ctx.info.options.wordlists}background.svg`);
    root.style.backgroundImage = `url("${ctx.asset(bg)}")`;

    const sky = el("div", { className: "gl-sky" });
    const instruction = el("p", { className: "gl-instruction" });
    const score = createScore();
    score.element.classList.add("gl-score");
    const keyboard = el("div", { className: "gl-keyboard" });
    root.append(sky, instruction, score.element, keyboard);

    let level = 0;
    let items: string[] = [];
    let queue: WordQueue;
    let sp: ReturnType<typeof speeds>;
    let fallingItems: Falling[] = [];
    let current: Falling | null = null;
    let subLevel = 0;
    let maxSubLevel = 0;
    let successRate = 1;
    let dropTimer = 0;
    let locked = false;
    let token = 0;

    const upper = () => !falling && Boolean(ctx.settings.uppercase);

    /** Wordlist of the current language: default-<locale>.json, its base language, then English. */
    async function loadWordlist(): Promise<WordLevel[]> {
      const base = String(ctx.info.options.wordlists);
      const loc = voicesLocale(getLocale());
      for (const name of [...new Set([loc, loc.split("_")[0], "en"])]) {
        try {
          const res = await fetch(ctx.asset(`${base}default-${name}.json`));
          if (res.ok) return (await res.json()).levels as WordLevel[];
        } catch {
          /* try the next one */
        }
      }
      return [];
    }

    // --------------------------------------------------------------- drawing

    function render(text: string): HTMLElement {
      if (falling === "dice") {
        const node = el("div", { className: "gl-item gl-dice" }, el("img", { src: ctx.asset(`activities/smallnumbers/resource/dice${text}.svg`), alt: text }));
        return node;
      }
      if (falling === "domino") return domino(Number(text));
      const node = el("div", { className: "gl-item gl-word" });
      for (const c of text) node.append(el("span", { textContent: c }));
      return node;
    }

    function domino(n: number): HTMLElement {
      const style = ctx.settings.domino ?? DOMINO.DOT;
      const node = el("div", { className: "gl-item gl-domino" });
      for (const v of dominoValues(n)) {
        const half = el("div", { className: "gl-half" });
        if (style === DOMINO.NUMBER) half.textContent = String(v);
        else if (style === DOMINO.ROMAN) half.textContent = ROMANS[v];
        else {
          for (const [cx, cy] of PIPS[v] ?? []) {
            const pip = style === DOMINO.IMAGE ? el("img", { className: "gl-pip-img", src: ctx.asset("activities/memory-enumerate/resource/butterfly.svg"), alt: "" }) : el("span", { className: "gl-pip" });
            pip.style.left = `${18 + cx * 32}%`;
            pip.style.top = `${18 + cy * 32}%`;
            half.append(pip);
          }
        }
        node.append(half);
      }
      return node;
    }

    function highlight(f: Falling) {
      if (falling) return;
      [...f.node.children].forEach((s, i) => s.classList.toggle("typed", i < f.typing.matched));
    }

    function renderKeyboard() {
      const rows = keyboardRows(items.map((w) => (upper() ? w.toLocaleUpperCase() : w)), mode, getLocale());
      keyboard.replaceChildren(
        ...rows.map((row) =>
          el(
            "div",
            { className: "gl-row" },
            ...row.map((k) => {
              const b = el("button", { type: "button", className: "gl-key", textContent: k });
              b.addEventListener("click", () => type(k));
              return b;
            }),
          ),
        ),
      );
    }

    // ---------------------------------------------------------------- level

    function clear() {
      clearTimeout(dropTimer);
      for (const f of fallingItems) {
        f.anim.cancel();
        f.node.remove();
      }
      fallingItems = [];
      current = null;
    }

    function setLevel(index: number) {
      ++token;
      clear();
      if (!levels.length) return;
      level = index;
      const lv = levels[level];
      items = useDataset ? datasetItems(lv) : lv.words.slice();
      maxSubLevel = Number(lv.sublevels) || items.length;
      queue = new WordQueue(items, !useDataset);
      sp = speeds(mode, level, lv, ctx.settings.speed ?? 10);
      subLevel = 0;
      successRate = 1;
      locked = false;
      score.set(0, maxSubLevel);
      instruction.textContent = ctx.tr(lv.objective);
      instruction.hidden = !instruction.textContent;
      renderKeyboard();
      drop();
    }

    function schedule() {
      clearTimeout(dropTimer);
      dropTimer = window.setTimeout(drop, sp.fallSpeed);
    }

    /** dropWord + createWord upstream (at most 4 items falling). */
    function drop() {
      if (locked) return;
      if (fallingItems.length > 3) return schedule();
      let text = queue.next();
      if (text === undefined) return schedule();
      if (upper()) text = text.toLocaleUpperCase();
      const node = render(text);
      sky.append(node);
      const maxX = Math.max(0, sky.clientWidth - node.offsetWidth);
      node.style.left = `${Math.random() * maxX}px`;
      const duration = ((sky.clientHeight / 2) * sp.speed) / successRate;
      const anim = node.animate([{ translate: `0 ${-node.offsetHeight}px` }, { translate: `0 ${sky.clientHeight}px` }], { duration, easing: "linear", fill: "forwards" });
      const f: Falling = { typing: new Typing(text), node, anim };
      anim.onfinish = () => missed(f);
      fallingItems.push(f);
      schedule();
    }

    function remove(f: Falling) {
      fallingItems = fallingItems.filter((x) => x !== f);
      if (current === f) current = null;
    }

    /** wordMissed upstream: the item comes back later. */
    function missed(f: Falling) {
      crash();
      queue.putBack(f.typing.text);
      remove(f);
      f.node.remove();
    }

    function crash() {
      if (successRate > 0.5) successRate -= 0.1;
      ctx.sounds.play("bad");
    }

    /** processKeyPress upstream. */
    function type(raw: string) {
      if (locked) return;
      instruction.hidden = true;
      const c = upper() ? raw.toLocaleUpperCase() : raw;
      if (current) {
        if (!current.typing.check(c)) {
          highlight(current);
          current = null;
          crash();
        } else {
          sayLetter(raw);
          highlight(current);
        }
      } else {
        current = fallingItems.find((f) => f.typing.check(c)) ?? null;
        // A failed check resets other items, like upstream.
        fallingItems.forEach(highlight);
        if (current) sayLetter(raw);
        else crash();
      }
      if (current?.typing.done) won(current);
    }

    function sayLetter(c: string) {
      ctx.voices.play(`alphabet/${soundFilenameForChar(c)}`, c);
    }

    function won(f: Falling) {
      remove(f);
      f.anim.pause();
      f.node.classList.add("won");
      setTimeout(() => f.node.remove(), 1000);
      successRate += 0.1;
      nextSubLevel();
    }

    function nextSubLevel() {
      subLevel++;
      score.set(subLevel, maxSubLevel);
      score.win(() => {});
      if (subLevel >= maxSubLevel) {
        locked = true;
        clearTimeout(dropTimer);
        ctx.bonus.good(() => ctx.nextLevel(), "lion");
        return;
      }
      // initSubLevel: a bit faster each time.
      sp.speed = Math.max(sp.speed - sp.incSpeed, sp.minSpeed);
      sp.fallSpeed = Math.max(sp.fallSpeed - sp.incFallSpeed, sp.minFallSpeed);
      if (!fallingItems.length) drop();
    }

    const ready = useDataset
      ? Promise.resolve()
      : loadWordlist().then((l) => {
          levels = l;
        });

    return {
      get levelCount() {
        return levels.length || 1;
      },
      ready,
      setLevel,
      onSettingsChanged() {
        setLevel(level);
      },
      onKey(e) {
        if (e.key.length === 1 && e.key !== " ") {
          type(e.key);
          return true;
        }
        return false;
      },
      destroy() {
        token++;
        locked = true;
        clear();
      },
    };
  },
};

