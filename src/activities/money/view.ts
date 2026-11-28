// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/money/MoneyCore.qml and MoneyArea.qml.

import "./money.css";
import { el, shuffle } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { formatMoney, makePayableStore, randomObject, sum, target, tuxPayment, type Money, type MoneyLevel, type Store } from "./engine";

const RES = "activities/money/";
const MODE = { AUTOMATIC: 1, OK_BUTTON: 2 } as const;

export const moneyEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: MODE.AUTOMATIC,
      choices: [
        { value: MODE.AUTOMATIC, label: "automatic" },
        { value: MODE.OK_BUTTON, label: "okButton" },
      ],
    },
  ],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as MoneyLevel[]);
    const cents = Boolean(ctx.info.options.cents);
    const back = Boolean(ctx.info.options.back);
    const root = ctx.root;
    root.classList.add("money");
    root.style.backgroundImage = `url("${ctx.asset(RES + "background.svg")}")`;

    const answerArea = el("div", { className: "money-area money-answer" });
    const store = el("div", { className: "money-store" });
    const ok = el("button", { type: "button", className: "money-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const storeArea = el("div", { className: "money-store-area" }, store, ok);
    const instructions = el("p", { className: "money-instructions" });
    instructions.setAttribute("aria-live", "polite");
    const pocketArea = el("div", { className: "money-area money-pocket" });
    root.append(el("div", { className: "money-column" }, answerArea, storeArea, instructions, pocketArea));

    let level = 0;
    let pocket: Money[] = [];
    let answer: Money[] = [];
    let shop: Store;
    let blocked = false;
    let cancelError = () => {};

    const manual = () => ctx.settings.mode === MODE.OK_BUTTON;
    const price = (v: number) => formatMoney(v, getLocale(), cents);

    function pieceButton(m: Money, onClick: () => void): HTMLButtonElement {
      const b = el("button", { type: "button", className: `money-piece${m.val > 2 ? " note" : ""}` }, el("img", { src: ctx.asset(m.img), alt: "" }));
      b.setAttribute("aria-label", price(m.val));
      b.addEventListener("click", () => !blocked && onClick());
      return b;
    }

    function render() {
      pocketArea.replaceChildren(...pocket.map((m, i) => pieceButton(m, () => pay(i))));
      answerArea.replaceChildren(...answer.map((m, i) => pieceButton(m, () => unpay(i))));
      ok.hidden = !manual();
      // Same item size in both areas, like columnLayout.itemSize upstream.
      root.style.setProperty("--pieces", String(Math.max(1, pocket.length + answer.length)));
    }

    function setLevel(index: number) {
      cancelError();
      level = index;
      const lv = levels[level];
      pocket = shuffle(lv.pocket);
      answer = [];
      blocked = false;
      shop = makePayableStore(lv, cents, back, level === 0);

      store.replaceChildren();
      if (back) {
        const tux = el("div", { className: "money-tux" }, el("img", { className: "money-tux-img", src: ctx.asset(RES + "tux.svg"), alt: "" }));
        const paid = el("div", { className: "money-tux-money" });
        for (const m of tuxPayment(lv)) paid.append(el("img", { src: ctx.asset(m.img), alt: price(m.val) }));
        tux.append(paid);
        store.append(tux);
      }
      for (const p of shop.prices) {
        store.append(el("figure", { className: "money-item" }, el("img", { src: ctx.asset(randomObject(p)), alt: "" }), el("figcaption", { textContent: price(p) })));
      }

      instructions.textContent = back ? ctx.t("moneyBack").replace("%1", price(lv.paid ?? 0)) : ctx.t("moneyPay");
      // Upstream shows the instructions on the first level; back modes need Tux's amount on every level.
      instructions.hidden = !back && level !== 0;
      render();
    }

    function pay(i: number) {
      ctx.sounds.playFile(RES + "resource/money1.wav");
      answer.push(...pocket.splice(i, 1));
      render();
      if (!manual()) check();
    }

    function unpay(i: number) {
      ctx.sounds.playFile(RES + "resource/money2.wav");
      pocket.push(...answer.splice(i, 1));
      render();
      if (!manual()) check();
    }

    function check() {
      const right = sum(answer) === target(levels[level], shop, back);
      if (right) {
        blocked = true;
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      } else if (manual()) {
        blocked = true;
        ctx.sounds.play("bad");
        cancelError = flashError(answerArea, () => (blocked = false));
      }
    }
    ok.addEventListener("click", () => !blocked && check());

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onSettingsChanged: render,
      destroy() {
        cancelError();
      },
    };
  },
};
