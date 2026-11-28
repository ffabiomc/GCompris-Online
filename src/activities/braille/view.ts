// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream braille_alphabets (BrailleAlphabets.qml, FirstScreen.qml,
// BrailleMap.qml), braille_fun (BrailleFun.qml) and louis-braille
// (LouisBraille.qml, ReorderList.qml).

import "./braille.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile, Translated } from "../../core/types";
import {
  alphabetLevel,
  CHART_LETTERS,
  CHART_NUMBERS,
  charOf,
  dotsOf,
  funQuestions,
  isLetter,
  Reorder,
  type AlphabetQuestion,
} from "./engine";

// ------------------------------------------------------------ braille cell
interface Cell {
  element: HTMLElement;
  dots: Set<number>;
  letters: boolean;
  readonly char: string;
  toggle(dot: number): void;
  show(char: string): void;
  clear(): void;
  enabled: boolean;
}

/** BrailleChar.qml: 2 × 3 dots; clickable cells show the dot numbers. */
function brailleCell(opts: { clickable?: boolean; char?: string; numbered?: boolean; onChange?: (c: Cell) => void } = {}): Cell {
  const element = el("div", { className: "br-cell" });
  const buttons: HTMLElement[] = [];
  // Dots 1-3 down the left column, 4-6 down the right (grid flows by row).
  for (const dot of [1, 4, 2, 5, 3, 6]) {
    const b = opts.clickable ? el("button", { type: "button", className: "br-dot" }) : el("span", { className: "br-dot" });
    b.dataset.dot = String(dot);
    if (opts.clickable) {
      b.setAttribute("aria-label", String(dot));
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => cell.enabled && cell.toggle(dot));
    }
    const wrap = el("span", { className: `br-slot ${dot <= 3 ? "left" : "right"}` }, b);
    if (opts.numbered) wrap.append(el("span", { className: "br-num", textContent: String(dot) }));
    element.append(wrap);
    buttons[dot] = b;
  }
  const cell: Cell = {
    element,
    dots: new Set(),
    letters: true,
    enabled: true,
    get char() {
      return charOf(cell.dots, cell.letters);
    },
    toggle(dot) {
      if (cell.dots.has(dot)) cell.dots.delete(dot);
      else cell.dots.add(dot);
      paint();
      opts.onChange?.(cell);
    },
    show(char) {
      cell.letters = !char || isLetter(char);
      cell.dots = new Set(dotsOf(char));
      paint();
    },
    clear() {
      cell.dots.clear();
      paint();
    },
  };
  function paint() {
    for (let d = 1; d <= 6; d++) {
      buttons[d].classList.toggle("on", cell.dots.has(d));
      buttons[d].setAttribute("aria-pressed", String(cell.dots.has(d)));
    }
  }
  if (opts.char) cell.show(opts.char);
  return cell;
}

/** A small card: braille cell with its character below. */
function card(char: string): HTMLElement {
  const c = el("div", { className: "br-card" }, el("div", { className: "br-card-cell" }, brailleCell({ char }).element), el("span", { textContent: char }));
  if (!char || char === " ") c.classList.add("empty");
  return c;
}

/** BrailleMap.qml: the chart of every character, in a dialog. */
function chartDialog(ctx: ActivityContext, host: HTMLElement): { open(): void; close(): boolean } {
  const dialog = el("div", { className: "br-chart" });
  dialog.setAttribute("role", "dialog");
  const close = el("button", { type: "button", className: "dialog-close" });
  close.setAttribute("aria-label", ctx.t("close"));
  dialog.append(
    close,
    el("div", { className: "br-chart-grid" }, ...CHART_LETTERS.map(card)),
    el("div", { className: "br-chart-grid" }, ...CHART_NUMBERS.map(card)),
  );
  host.append(dialog);
  close.addEventListener("click", () => dialog.classList.remove("open"));
  return {
    open() {
      dialog.classList.add("open");
      close.focus();
    },
    close() {
      const was = dialog.classList.contains("open");
      dialog.classList.remove("open");
      return was;
    },
  };
}

function chartButton(ctx: ActivityContext, onClick: () => void): HTMLButtonElement {
  const b = el("button", { type: "button", className: "br-chart-button" }, el("img", { src: ctx.asset("activities/braille_alphabets/resource/braille_button.svg"), alt: "" }));
  b.setAttribute("aria-label", "Braille");
  b.addEventListener("click", onClick);
  return b;
}

// -------------------------------------------------------- braille_alphabets
function alphabets(ctx: ActivityContext, levelFiles: LevelFile[]) {
  const datasets = levelFiles.map((f) => (f.data as AlphabetQuestion[][])[0]);
  const root = ctx.root;
  root.classList.add("braille", "br-alphabets");
  root.style.backgroundImage = `url("${ctx.asset("activities/braille_alphabets/resource/background.svg")}")`;

  const question = el("p", { className: "br-question" });
  question.setAttribute("aria-live", "polite");
  const reference = el("div", { className: "br-reference" });
  const shown = el("div", { className: "br-shown" });
  const playable = brailleCell({ clickable: true, numbered: true, onChange: changed });
  const playArea = el("div", { className: "br-play" }, playable.element, shown);
  const score = createScore();
  score.element.classList.add("br-score");
  const chart = chartDialog(ctx, root);
  root.append(question, reference, el("div", { className: "br-middle" }, playArea), chartButton(ctx, () => chart.open()), score.element);

  // FirstScreen.qml: the introduction, shown when the activity starts.
  const intro = el("div", { className: "br-intro" });
  intro.style.backgroundImage = `url("${ctx.asset("activities/braille_alphabets/resource/intro_bg.svg")}")`;
  const introCell = brailleCell({ clickable: true, numbered: true });
  const start = el("button", { type: "button", className: "br-start" }, el("span", { textContent: ctx.t("brStart") }), el("img", { src: ctx.asset("activities/braille_alphabets/resource/tux_braille.svg"), alt: "" }));
  intro.append(
    el("h2", { textContent: ctx.t("brTitle") }),
    el("div", { className: "br-intro-body" }, el("div", { className: "br-intro-cell" }, introCell.element), el("div", {}, el("p", { textContent: ctx.t("brIntro1") }), el("p", { textContent: ctx.t("brIntro2") }))),
    start,
  );
  root.append(intro);
  start.addEventListener("click", () => {
    intro.remove();
    playable.element.querySelector("button")?.focus();
  });

  let questions: AlphabetQuestion[] = [];
  let index = 0;
  let instruction = "";
  let blocked = false;

  function setLevel(n: number) {
    const lvl = alphabetLevel(n);
    const data = datasets[lvl.dataset];
    instruction = lvl.instruction ? ctx.t(lvl.instruction) : "";
    reference.hidden = !lvl.withChart;
    reference.replaceChildren(...data.map((q) => card(q.letter)));
    questions = shuffle([...data]);
    playable.letters = isLetter(questions[0].letter);
    index = 0;
    score.set(0, questions.length);
    ask();
  }

  function ask() {
    playable.clear();
    shown.textContent = "";
    const q = questions[index];
    question.textContent = ctx.tr(q.text).replace("%1", q.letter) + (instruction ? `\n${instruction}` : "");
    blocked = false;
    playable.enabled = true;
  }

  function changed(c: Cell) {
    ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
    shown.textContent = c.char;
    if (blocked || c.char !== questions[index].letter) return;
    blocked = true;
    playable.enabled = false;
    index++;
    score.set(index, questions.length);
    ctx.sounds.play("good");
    score.win(() => {
      if (index >= questions.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
      else ask();
    });
  }

  return {
    get levelCount() {
      return datasets.length * 2;
    },
    setLevel,
    onKey(e: KeyboardEvent) {
      if (intro.isConnected) {
        if (e.key === "Enter" || e.key === " ") {
          start.click();
          return true;
        }
        return false;
      }
      if (e.key === "Escape" && chart.close()) return true;
      if (/^[1-6]$/.test(e.key)) {
        if (!blocked) playable.toggle(Number(e.key));
        return true;
      }
      if (e.key === " ") {
        chart.open();
        return true;
      }
      return false;
    },
    destroy() {},
  };
}

// ---------------------------------------------------------------- braille_fun
function fun(ctx: ActivityContext) {
  const root = ctx.root;
  root.classList.add("braille", "br-fun");
  root.style.backgroundImage = `url("${ctx.asset("activities/braille_fun/resource/hillside.svg")}")`;
  const text = el("span", { className: "br-plane-text" });
  const plane = el("div", { className: "br-plane" }, el("img", { src: ctx.asset("activities/braille_fun/resource/plane.svg"), alt: "" }), text);
  const sky = el("div", { className: "br-sky" }, plane);
  sky.setAttribute("aria-live", "polite");
  const cards = el("div", { className: "br-fun-cards" });
  const score = createScore();
  score.element.classList.add("br-score");
  const chart = chartDialog(ctx, root);
  root.append(sky, cards, chartButton(ctx, () => chart.open()), score.element);

  let questions: string[] = [];
  let index = 0;
  let cells: { cell: Cell; label: HTMLElement }[] = [];
  let blocked = false;

  function setLevel(n: number) {
    questions = funQuestions(n);
    index = 0;
    score.set(0, questions.length);
    cells = Array.from({ length: n + 1 }, () => {
      const label = el("span", { className: "br-fun-letter" });
      const cell = brailleCell({ clickable: true, numbered: true, onChange: changed });
      return { cell, label };
    });
    cards.replaceChildren(...cells.map(({ cell, label }) => el("div", { className: "br-fun-card" }, el("div", { className: "br-card-cell" }, cell.element), label)));
    ask();
  }

  function ask() {
    text.textContent = questions[index];
    for (const c of cells) {
      c.cell.clear();
      c.cell.enabled = true;
      c.label.textContent = "";
    }
    // Restart the flight.
    plane.classList.remove("flying");
    void plane.offsetWidth;
    plane.classList.add("flying");
    blocked = false;
  }

  function changed() {
    const q = questions[index];
    cells.forEach((c, i) => {
      c.label.textContent = c.cell.char;
      c.label.classList.toggle("found", c.cell.char === q[i]);
    });
    if (blocked || cells.map((c) => c.cell.char).join("") !== q) {
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      return;
    }
    blocked = true;
    for (const c of cells) c.cell.enabled = false;
    index++;
    score.set(index, questions.length);
    ctx.sounds.play("good");
    score.win(() => {
      if (index >= questions.length) ctx.bonus.good(() => ctx.nextLevel(), "tux");
      else ask();
    });
  }

  return {
    get levelCount() {
      return 3;
    },
    setLevel,
    onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && chart.close()) return true;
      if (/^[1-6]$/.test(e.key) && !blocked) {
        // The keyboard writes in the first cell that is not right yet.
        const q = questions[index];
        const target = cells.find((c, i) => c.cell.char !== q[i]) ?? cells[0];
        target.cell.toggle(Number(e.key));
        return true;
      }
      if (e.key === " ") {
        chart.open();
        return true;
      }
      return false;
    },
    destroy() {},
  };
}

// -------------------------------------------------------------- louis-braille
interface StoryEvent {
  text: Translated;
  year: string;
  img: string;
}

function story(ctx: ActivityContext, levelFiles: LevelFile[]) {
  const events = (levelFiles[0]?.data as StoryEvent[][])[0];
  const root = ctx.root;
  root.classList.add("braille", "br-story");
  const name = el("div", { className: "br-name" }, ..."LOUIS BRAILLE".split("").map(card));

  const year = el("div", { className: "br-year" });
  const textEl = el("p", { className: "br-event-text" });
  const img = el("img", { className: "br-event-img", alt: "" });
  const prev = el("button", { type: "button", className: "br-nav" }, el("img", { src: ctx.asset("core/resource/bar_previous.svg"), alt: "" }));
  const next = el("button", { type: "button", className: "br-nav" }, el("img", { src: ctx.asset("core/resource/bar_next.svg"), alt: "" }));
  prev.setAttribute("aria-label", "←");
  next.setAttribute("aria-label", "→");
  const page = el("div", { className: "br-page" }, prev, el("div", { className: "br-event" }, year, img, textEl), next);
  page.setAttribute("aria-live", "polite");

  const list = el("ol", { className: "br-list" });
  const listScreen = el("div", { className: "br-list-screen" }, el("p", { className: "br-question", textContent: ctx.t("brArrange") }), list);
  listScreen.hidden = true;
  root.append(name, page, listScreen);

  let count = 0;
  let reorder: Reorder;
  let blocked = false;

  function showEvent() {
    const e = events[count];
    year.textContent = e.year;
    textEl.textContent = ctx.tr(e.text);
    img.src = ctx.asset(e.img);
  }

  function startList() {
    reorder = new Reorder(events.length);
    blocked = false;
    page.hidden = true;
    name.hidden = true;
    listScreen.hidden = false;
    renderList();
  }

  function renderList() {
    list.replaceChildren(
      ...reorder.order.map((ev, i) => {
        const b = el("button", { type: "button", textContent: ctx.tr(events[ev].text) });
        b.classList.toggle("placed", reorder.placed(i));
        b.classList.toggle("selected", reorder.selected === i);
        b.addEventListener("click", () => {
          if (blocked) return;
          reorder.click(i);
          renderList();
          (list.children[i]?.firstElementChild as HTMLElement | null)?.focus();
          if (reorder.done) {
            blocked = true;
            ctx.bonus.good(startList, "tux");
          }
        });
        return el("li", {}, b);
      }),
    );
  }

  prev.addEventListener("click", () => {
    count = count === 0 ? events.length - 1 : count - 1;
    showEvent();
  });
  next.addEventListener("click", () => {
    if (count === events.length - 1) {
      count = 0;
      startList();
    } else {
      count++;
      showEvent();
    }
  });

  return {
    get levelCount() {
      return 1;
    },
    setLevel() {
      count = 0;
      page.hidden = false;
      name.hidden = false;
      listScreen.hidden = true;
      showEvent();
    },
    onKey(e: KeyboardEvent) {
      if (!page.hidden && e.key === "ArrowRight") next.click();
      else if (!page.hidden && e.key === "ArrowLeft") prev.click();
      else return false;
      return true;
    },
    destroy() {},
  };
}

export const brailleEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = ctx.info.options.mode;
    if (mode === "fun") return fun(ctx);
    if (mode === "story") return story(ctx, levelFiles);
    return alphabets(ctx, levelFiles);
  },
};
