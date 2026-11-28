// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/bargame/Bargame.qml (bargame against Tux,
// bargame_2players): choose how many balls to put with the ball button, then
// OK. Whoever has to fill the last hole loses.

import "./bargame.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { Bargame, LEVELS, MODES, type Player } from "./engine";

export const bargameEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "bgDifficulty",
      default: 1,
      choices: [
        { value: 1, label: "bgEasy" },
        { value: 2, label: "bgMedium" },
        { value: 3, label: "bgDifficult" },
      ],
    },
  ],

  create(ctx: ActivityContext) {
    const twoPlayers = Boolean(ctx.info.options.twoPlayers);
    const res = (f: string) => ctx.asset(`activities/bargame/resource/${f}`);
    const root = ctx.root;
    root.classList.add("bargame");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const holes = el("div", { className: "bg-holes" });
    const count = el("span", { className: "bg-count" });
    const ballImg = el("img", { alt: "" });
    const chooser = el("button", { type: "button", className: "bg-chooser" }, ballImg, count);
    const ok = el("button", { type: "button", className: "bg-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const tux = el("button", { type: "button", className: "bg-tux" }, el("img", { src: res("tux.svg"), alt: "Tux" }));
    tux.hidden = twoPlayers;
    const score = (n: Player) => {
      const c = el("span", { className: "bg-wins", textContent: "0" });
      const e = el("div", { className: `bg-score p${n}` }, el("img", { src: res(`ball_${n}b.svg`), alt: "" }), c);
      e.style.backgroundImage = `url("${res(`score_${n}.svg`)}")`;
      return { e, c };
    };
    const s1 = score(1);
    const s2 = score(2);
    root.append(
      el("div", { className: "bg-scores" }, s1.e, s2.e),
      el("div", { className: "bg-board" }, holes),
      el("div", { className: "bg-controls" }, chooser, ok, tux),
    );

    let game: Bargame;
    let level = 0;
    let n = 1;
    let starter: Player = 1;
    const wins = [0, 0];
    let timer = 0;
    let busy = false;
    const mode = () => MODES[(ctx.settings.mode ?? 1) - 1] ?? MODES[0];

    function setLevel(index: number) {
      level = index;
      newGame();
    }

    function newGame() {
      clearTimeout(timer);
      game = new Bargame(mode(), level, starter);
      n = game.mode.min;
      busy = false;
      render();
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function render() {
      const size = game.mode.boardSize;
      holes.style.setProperty("--n", String(size));
      holes.replaceChildren(
        ...Array.from({ length: size }, (_, i) => {
          const last = i === size - 1;
          const h = el("div", { className: "bg-hole" }, el("img", { src: res(last ? "case_last.svg" : "case.svg"), alt: "" }));
          const owner = game.holes[i];
          if (owner) h.append(el("img", { className: "bg-ball", src: res(`ball_${owner}.svg`), alt: String(owner) }));
          h.append(el("img", { className: "bg-mask", src: res(last ? "mask_last.svg" : "mask.svg"), alt: "" }));
          return h;
        }),
      );
      const turn = game.toPlay;
      ballImg.src = res(`ball_${turn}b.svg`);
      count.textContent = String(n);
      chooser.setAttribute("aria-label", String(n));
      const myTurn = !game.over && !busy && (twoPlayers || turn === 1);
      chooser.disabled = !myTurn;
      ok.disabled = !myTurn;
      tux.disabled = game.filled > 0 || busy;
      s1.c.textContent = String(wins[0]);
      s2.c.textContent = String(wins[1]);
      s1.e.classList.toggle("turn", !game.over && turn === 1);
      s2.e.classList.toggle("turn", !game.over && turn === 2);
    }

    function play(value: number) {
      game.play(value);
      ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
      n = game.mode.min;
      if (game.over) {
        const winner: Player = game.loser === 1 ? 2 : 1;
        wins[winner - 1]++;
        // In two players mode the other player begins next time.
        if (twoPlayers) starter = starter === 1 ? 2 : 1;
        busy = true;
        render();
        const next = () => newGame();
        if (!twoPlayers && winner === 2) ctx.bonus.bad(next, "flower");
        else ctx.bonus.good(next, "flower");
        return;
      }
      render();
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function tuxTurn() {
      busy = true;
      render();
      timer = window.setTimeout(() => {
        busy = false;
        play(game.tuxChoice());
      }, 1000);
    }

    chooser.addEventListener("click", () => {
      n = n >= game.mode.max ? game.mode.min : n + 1;
      render();
    });
    ok.addEventListener("click", () => {
      if (!ok.disabled) play(n);
    });
    // Before the first ball, a click on Tux lets him begin.
    tux.addEventListener("click", () => {
      if (game.filled > 0 || busy) return;
      game.toPlay = 2;
      tuxTurn();
    });

    return {
      get levelCount() {
        return LEVELS;
      },
      setLevel,
      onSettingsChanged() {
        newGame();
      },
      onKey(e) {
        if (e.key === "Enter") {
          ok.click();
          return true;
        }
        if (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowRight") {
          chooser.click();
          return true;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
          if (chooser.disabled) return true;
          n = n <= game.mode.min ? game.mode.max : n - 1;
          render();
          return true;
        }
        if (/^[1-9]$/.test(e.key) && !chooser.disabled) {
          const v = Number(e.key);
          if (v >= game.mode.min && v <= game.mode.max) {
            n = v;
            render();
          }
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
      },
    };
  },
};
