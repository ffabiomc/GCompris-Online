// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/lang/lang_api.js: the word set (chapters
// of lessons of words with an image and a voice) and its translation
// (content-<locale>.json, keyed by the voice file name).

export interface LangWord {
  description: string;
  /** Asset path of the picture. */
  image: string;
  /** Voice path, as voices.play() expects it (e.g. "words/color"). */
  voice: string;
  translatedTxt: string;
}

export interface LangLesson {
  name: string;
  words: LangWord[];
}

interface RawWord {
  description: string;
  image: string;
  voice: string;
}
interface RawChapter {
  name: string;
  content: { name: string; content: RawWord[] }[];
}

export const LANG_DIR = "activities/lang/resource";

/** Locales to try, as loadDataset: xx_YY, then xx, then English. */
export function contentLocales(locale: string): string[] {
  const short = locale.split(/[_@]/)[0];
  return [...new Set([locale, short, "en"])];
}

/** All lessons (getAllLessons + getLessonWords): untranslated words are dropped. */
export function buildLessons(chapters: RawChapter[], content: Record<string, string>): LangLesson[] {
  const lessons: LangLesson[] = [];
  for (const c of chapters)
    for (const l of c.content) {
      const words: LangWord[] = [];
      for (const w of l.content) {
        const file = w.voice.slice(w.voice.lastIndexOf("/") + 1).replace("$CA", "ogg");
        const txt = content[file];
        if (!txt) continue;
        const voice = w.voice.match(/^voices-\$CA\/\$LOCALE\/(.+)\.\$CA$/)?.[1] ?? "";
        words.push({ description: w.description, image: `${LANG_DIR}/words_sample/${w.image}`, voice, translatedTxt: txt });
      }
      lessons.push({ name: l.name, words });
    }
  return lessons;
}

/** Loads the sample word set in the first available language. */
export async function loadLessons(asset: (p: string) => string, locale: string): Promise<{ lessons: LangLesson[]; locale: string }> {
  const chapters: RawChapter[] = await (await fetch(asset(`${LANG_DIR}/words_sample.json`))).json();
  for (const l of contentLocales(locale)) {
    const r = await fetch(asset(`${LANG_DIR}/content-${l}.json`)).catch(() => null);
    if (!r?.ok) continue;
    const content = await r.json().catch(() => null);
    if (content) return { lessons: buildLessons(chapters, content), locale: l };
  }
  return { lessons: [], locale: "en" };
}
