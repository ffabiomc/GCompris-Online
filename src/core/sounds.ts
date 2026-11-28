// SPDX-License-Identifier: GPL-3.0-or-later

import type { Sounds } from "./types";

const FILES = {
  good: "core/resource/sounds/completetask.wav",
  bad: "core/resource/sounds/crash.wav",
  bonus: "core/resource/sounds/bonus.wav",
} as const;

export function createSounds(asset: (p: string) => string): Sounds {
  const cache = new Map<string, HTMLAudioElement>();
  const playUrl = (url: string) => {
    let audio = cache.get(url);
    if (!audio) {
      audio = new Audio(url);
      audio.preload = "auto";
      cache.set(url, audio);
    }
    audio.currentTime = 0;
    // Browsers can refuse playback before a user gesture; sound is optional.
    audio.play().catch(() => {});
  };
  return {
    play: (name) => playUrl(asset(FILES[name])),
    playFile: (path) => playUrl(asset(path)),
  };
}
