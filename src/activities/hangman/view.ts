// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/hangman/Hangman.qml: guess the word of the
// lang word set letter by letter. Each wrong letter costs a petal of the
// flower and clears the fog over the picture a bit more.

import "./hangman.css";
import { el, shuffle } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { loadLessons, type LangLesson, type LangWord } from "../lang/data";
import { Hangman, keyboardRows } from "./engine";

const SIZE = 256;

export const hangmanEngine: Engine = {
  settings: () => [
    { type: "toggle", key: "easyModeImage", label: "hgImageHint", default: 1 },
    { type: "toggle", key: "easyModeAudio", label: "hgAudioHint", default: 1 },
  ],

  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/hangman/resource/${f}`);
    const root = ctx.root;
    root.classList.add("hangman");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const flower = el("img", { className: "hg-flower", alt: "" });
    const attempted = el("p", { className: "hg-attempted" });
    const score = createScore();
    const canvas = el("canvas", { className: "hg-picture" });
    canvas.width = canvas.height = SIZE;
    const good = el("img", { className: "hg-good", src: ctx.asset("core/resource/apply.svg"), alt: "" });
    const ok = el("button", { type: "button", className: "hg-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const hidden = el("p", { className: "hg-word" });
    hidden.setAttribute("aria-live", "polite");
    const keyboard = el("div", { className: "hg-keyboard" });
    root.append(
      el("div", { className: "hg-top" }, flower, attempted, score.element),
      el("div", { className: "hg-middle" }, el("div", { className: "hg-frame" }, canvas), el("div", { className: "hg-side" }, good, ok)),
      hidden,
      keyboard,
    );

    let lessons: LangLesson[] = [];
    let contentLocale = "en";
    let words: LangWord[] = [];
    let index = 0;
    let game: Hangman;
    let timer = 0;
    const keys = new Map<string, HTMLButtonElement>();

    // The picture and its fog mask (upstream: MultiEffect with fog.png).
    const fog = new Image();
    let fogAlpha: Uint8ClampedArray | null = null;
    fog.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = SIZE;
      const g = c.getContext("2d")!;
      g.drawImage(fog, 0, 0, SIZE, SIZE);
      fogAlpha = g.getImageData(0, 0, SIZE, SIZE).data;
      draw();
    };
    fog.src = res("fog.png");
    let picture: HTMLImageElement | null = null;
    let threshold = 1;

    function draw() {
      const g = canvas.getContext("2d", { willReadFrequently: true })!;
      g.clearRect(0, 0, SIZE, SIZE);
      if (!picture?.complete || !picture.naturalWidth || !fogAlpha) return;
      g.drawImage(picture, 0, 0, SIZE, SIZE);
      if (threshold <= 0) return;
      const img = g.getImageData(0, 0, SIZE, SIZE);
      const d = img.data;
      for (let i = 3; i < d.length; i += 4) {
        // Soft threshold, as maskSpreadAtMin: 0.5.
        const m = fogAlpha[i] / 255;
        const a = Math.min(1, Math.max(0, (m - threshold) / 0.12 + 0.5));
        d[i] = d[i] * a;
      }
      g.putImageData(img, 0, 0);
    }

    const ready = (async () => {
      const r = await loadLessons(ctx.asset, getLocale());
      lessons = r.lessons;
      contentLocale = r.locale;
    })();

    function setLevel(i: number) {
      clearTimeout(timer);
      const lesson = lessons[i];
      words = shuffle([...lesson.words]);
      index = 0;
      keyboard.replaceChildren();
      keys.clear();
      for (const row of keyboardRows(lesson.words.map((w) => w.translatedTxt), contentLocale)) {
        const r = el("div", { className: "hg-row" });
        for (const letter of row) {
          const b = el("button", { type: "button", className: "hg-key", textContent: letter });
          b.addEventListener("click", () => guess(letter));
          keys.set(letter, b);
          r.append(b);
        }
        keyboard.append(r);
      }
      newWord();
    }

    function newWord() {
      clearTimeout(timer);
      const w = words[index];
      game = new Hangman(w.translatedTxt);
      score.set(index + 1, words.length);
      good.hidden = true;
      ok.hidden = true;
      keys.forEach((b) => {
        b.disabled = false;
        b.classList.remove("good", "bad");
      });
      canvas.hidden = !ctx.settings.easyModeImage;
      threshold = 1;
      picture = new Image();
      picture.onload = draw;
      picture.src = ctx.asset(w.image);
      update();
    }

    function update() {
      flower.src = ctx.asset(`activities/reversecount/resource/flower${game.lives}.svg`);
      attempted.textContent = ctx.t("hgAttempted").replace("%1", [...game.tried].sort().join(", "));
      hidden.textContent = game.lost ? game.word : game.hidden.join(" ");
      threshold = game.won ? 0 : 0.15 * game.lives;
      draw();
    }

    const playWord = () => ctx.voices.play(words[index].voice, words[index].translatedTxt);

    function guess(letter: string) {
      if (!ok.hidden || !good.hidden) return;
      const r = game.guess(letter);
      if (r === "repeat" || r === "over") return;
      const key = keys.get(letter.toLocaleLowerCase());
      if (key) {
        key.disabled = true;
        key.classList.add(r);
      }
      if (r === "bad") {
        flower.classList.remove("lost");
        void flower.offsetWidth;
        flower.classList.add("lost");
        if (game.lives === 3 && ctx.settings.easyModeAudio) playWord();
      }
      update();
      if (game.lost) {
        playWord();
        ctx.bonus.bad(() => {
          ok.hidden = false;
          ok.focus();
        }, "lion");
      } else if (game.won) {
        playWord();
        good.hidden = false;
        timer = window.setTimeout(() => ctx.bonus.good(next, "lion"), 2000);
      }
    }

    function next() {
      index++;
      if (index >= words.length) ctx.nextLevel();
      else newWord();
    }

    ok.addEventListener("click", next);

    return {
      ready,
      get levelCount() {
        return lessons.length;
      },
      setLevel,
      onSettingsChanged() {
        canvas.hidden = !ctx.settings.easyModeImage;
      },
      onKey(e) {
        if (e.key === "Enter" && !ok.hidden) {
          next();
          return true;
        }
        if (e.key.length === 1 && /\p{L}/u.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          guess(e.key);
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
        ctx.voices.stop();
      },
    };
  },
};
