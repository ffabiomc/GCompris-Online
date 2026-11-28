// SPDX-License-Identifier: GPL-3.0-or-later
// Voices, in two layers:
//  1. Recorded GCompris voices, when imported (tools/import-gcompris.mjs
//     --voices <dir>): public/gcompris/voices/<locale>/<path>.ogg, listed
//     in voices.json so missing files are never requested.
//  2. Otherwise the browser's speech synthesis (Web Speech API), in the
//     current language, when the device has a voice for it.

import { getLocale } from "./i18n";

let index: Record<string, string[]> | null = null;

export async function initVoices(base: string): Promise<void> {
  try {
    const res = await fetch(`${base}voices.json`);
    index = res.ok ? await res.json() : {};
  } catch {
    index = {};
  }
}

/** Port of ApplicationInfo::getVoicesLocale: country-specific voices only for a few locales. */
export function voicesLocale(locale: string): string {
  const specific = ["en_GB", "en_US", "pt_BR", "zh_CN", "zh_TW"];
  const hit = specific.find((s) => locale.startsWith(s));
  if (hit) return hit;
  if (locale === "en") return "en_US";
  return locale.split(/[_@]/)[0];
}

/** Port of core.js getSoundFilenamForChar (without the audio extension). */
export function soundFilenameForChar(text: string): string {
  return [...text.toLowerCase()].map((c) => "U" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")).join("");
}

function synthesisVoice(locale: string): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const tag = locale.split("@")[0].replace("_", "-").toLowerCase();
  const lang = tag.split("-")[0];
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === tag) ??
    voices.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === lang) ??
    null
  );
}

// Voices load asynchronously in some browsers: ask early so they are ready.
if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices();

export interface Voices {
  /** Whether something can speak in the current language. */
  available(): boolean;
  /**
   * Plays the recorded voice `path` (e.g. "alphabet/U0037"), or speaks
   * `text` with speech synthesis when there is no recording.
   */
  play(path: string, text: string): void;
  isPlaying(): boolean;
  stop(): void;
}

export function createVoices(asset: (p: string) => string): Voices {
  let audio: HTMLAudioElement | null = null;

  const recorded = (path: string) => {
    const loc = voicesLocale(getLocale());
    return index?.[loc]?.includes(path) ? asset(`voices/${loc}/${path}.ogg`) : null;
  };

  const voices: Voices = {
    available() {
      const loc = voicesLocale(getLocale());
      return Boolean(index?.[loc]?.length) || synthesisVoice(getLocale()) !== null;
    },
    play(path, text) {
      voices.stop();
      const url = recorded(path);
      if (url) {
        audio = new Audio(url);
        audio.play().catch(() => {});
        return;
      }
      const voice = synthesisVoice(getLocale());
      if (!voice) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voice.lang;
      try {
        u.voice = voice;
      } catch {
        /* lang alone still selects a matching voice */
      }
      u.rate = 0.9;
      speechSynthesis.speak(u);
    },
    isPlaying() {
      return Boolean(audio && !audio.paused && !audio.ended) || (typeof speechSynthesis !== "undefined" && speechSynthesis.speaking);
    },
    stop() {
      audio?.pause();
      audio = null;
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    },
  };
  return voices;
}
