// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/Tutorial.qml: an introduction in steps (text and an
// illustration) with Previous / Next / Skip, shown over the activity.

import { el } from "./core";
import type { ActivityContext } from "./types";

export interface TutorialStep {
  text: string;
  /** Builds the illustration of the step. */
  content?: () => HTMLElement;
}

/** With `intro`, behaves like IntroMessage.qml: Skip reads Start on the last step. */
export function showTutorial(ctx: ActivityContext, steps: TutorialStep[], onClose: () => void, intro = false): { close: () => void; key: (e: KeyboardEvent) => boolean } {
  let step = 0;
  const text = el("p", { className: "tutorial-text" });
  const prev = el("button", { type: "button", className: "tutorial-button", textContent: ctx.t("tutPrevious") });
  const next = el("button", { type: "button", className: "tutorial-button", textContent: ctx.t("tutNext") });
  const skip = el("button", { type: "button", className: "tutorial-button", textContent: ctx.t("tutSkip") });
  const body = el("div", { className: "tutorial-content" });
  const overlay = el("div", { className: "tutorial" }, text, el("div", { className: "tutorial-buttons" }, prev, next, skip), body);
  const show = () => {
    text.textContent = steps[step].text;
    body.replaceChildren(...(steps[step].content ? [steps[step].content!()] : []));
    prev.hidden = step === 0;
    next.hidden = step === steps.length - 1;
    if (intro) skip.textContent = ctx.t(next.hidden ? "tutStart" : "tutSkip");
  };
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    overlay.remove();
    onClose();
  };
  prev.addEventListener("click", () => {
    step = Math.max(0, step - 1);
    show();
  });
  next.addEventListener("click", () => {
    step = Math.min(steps.length - 1, step + 1);
    show();
  });
  skip.addEventListener("click", close);
  ctx.root.append(overlay);
  show();
  return {
    close,
    key(e) {
      if (!open) return false;
      if (e.key === "ArrowRight") next.click();
      else if (e.key === "ArrowLeft") prev.click();
      else if (e.key === "Enter" || e.key === "Escape") close();
      else return false;
      return true;
    },
  };
}
