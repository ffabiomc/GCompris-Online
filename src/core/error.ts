// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/ErrorRectangle.qml: blinks the element in red, then
// calls releaseControls. Returns a function that cancels it.

const DURATION = 1200;

export function flashError(target: HTMLElement, releaseControls: () => void): () => void {
  target.classList.remove("error-flash");
  void target.offsetWidth;
  target.classList.add("error-flash");
  const timer = window.setTimeout(() => {
    target.classList.remove("error-flash");
    releaseControls();
  }, DURATION);
  return () => {
    clearTimeout(timer);
    target.classList.remove("error-flash");
  };
}
