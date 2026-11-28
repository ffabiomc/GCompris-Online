// SPDX-License-Identifier: GPL-3.0-or-later

import type { Sounds } from "./types";

const FILES = {
  good: "core/resource/sounds/completetask.wav",
  bad: "core/resource/sounds/crash.wav",
  bonus: "core/resource/sounds/bonus.wav",
} as const;

export function createSounds(asset: (p: string) => string): Sounds {
  const cache = new Map<string, HTMLAudioElement>();
  return {
    play(name) {
      let audio = cache.get(name);
      if (!audio) {
        audio = new Audio(asset(FILES[name]));
        audio.preload = "auto";
        cache.set(name, audio);
      }
      audio.currentTime = 0;
      // Browsers can refuse playback before a user gesture; sound is optional.
      audio.play().catch(() => {});
    },
  };
}
