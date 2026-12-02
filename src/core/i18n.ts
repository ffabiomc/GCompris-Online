// SPDX-License-Identifier: GPL-3.0-or-later
// Translations come from upstream GCompris .po files (see tools/import-gcompris.mjs).

import type { ActivityInfo, Translated } from "./types";
import { load, save } from "./storage";

const RTL = new Set(["ar", "fa", "he", "ug", "ur"]);

/** Strings that exist only in this port (not in upstream .po files). */
const LOCAL: Record<string, Translated> = {
  home: { en: "Home", pt_BR: "Início", pt: "Início", es: "Inicio", fr: "Accueil" },
  help: { en: "Help", pt_BR: "Ajuda", pt: "Ajuda", es: "Ayuda", fr: "Aide" },
  config: { en: "Settings", pt_BR: "Configurações", pt: "Definições", es: "Configuración", fr: "Paramètres" },
  previous: { en: "Previous level", pt_BR: "Nível anterior", pt: "Nível anterior", es: "Nivel anterior", fr: "Niveau précédent" },
  next: { en: "Next level", pt_BR: "Próximo nível", pt: "Nível seguinte", es: "Nivel siguiente", fr: "Niveau suivant" },
  ok: { en: "OK", pt_BR: "OK" },
  close: { en: "Close", pt_BR: "Fechar", pt: "Fechar", es: "Cerrar", fr: "Fermer" },
  language: { en: "Language", pt_BR: "Idioma", pt: "Idioma", es: "Idioma", fr: "Langue" },
  hint: { en: "Hint", pt_BR: "Dica", pt: "Dica", es: "Pista", fr: "Indice" },
  repeat: { en: "Repeat", pt_BR: "Repetir", pt: "Repetir", es: "Repetir", fr: "Répéter" },
  backspace: { en: "Delete", pt_BR: "Apagar", pt: "Apagar", es: "Borrar", fr: "Effacer" },
  "section.all": { en: "All activities", pt_BR: "Todas as atividades", pt: "Todas as atividades", es: "Todas las actividades", fr: "Toutes les activités" },
  "section.computer": { en: "Computer", pt_BR: "Computador", pt: "Computador", es: "Ordenador", fr: "Ordinateur" },
  "section.discovery": { en: "Discovery", pt_BR: "Descoberta", pt: "Descoberta", es: "Descubrimiento", fr: "Découverte" },
  "section.sciences": { en: "Sciences", pt_BR: "Ciências", pt: "Ciências", es: "Ciencias", fr: "Sciences" },
  "section.fun": { en: "Fun", pt_BR: "Diversão", pt: "Diversão", es: "Diversión", fr: "Amusement" },
  "section.math": { en: "Mathematics", pt_BR: "Matemática", pt: "Matemática", es: "Matemáticas", fr: "Mathématiques" },
  "section.puzzle": { en: "Puzzles", pt_BR: "Quebra-cabeças", pt: "Quebra-cabeças", es: "Rompecabezas", fr: "Puzzles" },
  "section.reading": { en: "Reading", pt_BR: "Leitura", pt: "Leitura", es: "Lectura", fr: "Lecture" },
  "section.strategy": { en: "Strategy", pt_BR: "Estratégia", pt: "Estratégia", es: "Estrategia", fr: "Stratégie" },
  offline: { en: "Make available offline", pt_BR: "Disponibilizar offline", pt: "Disponibilizar offline", es: "Disponible sin conexión", fr: "Rendre disponible hors ligne" },
  "offline.intro": {
    en: "Downloads all the activities (%1) so they work without internet. A Wi-Fi network is best.",
    pt_BR: "Baixa todas as atividades (%1) para usar sem internet. De preferência, use uma rede Wi-Fi.",
    pt: "Transfere todas as atividades (%1) para usar sem internet. De preferência, use uma rede Wi-Fi.",
    es: "Descarga todas las actividades (%1) para usarlas sin internet. Mejor con una red Wi-Fi.",
    fr: "Télécharge toutes les activités (%1) pour les utiliser sans internet. Utilisez de préférence le Wi-Fi.",
  },
  "offline.download": { en: "Download", pt_BR: "Baixar", pt: "Transferir", es: "Descargar", fr: "Télécharger" },
  "offline.cancel": { en: "Cancel", pt_BR: "Cancelar", pt: "Cancelar", es: "Cancelar", fr: "Annuler" },
  "offline.progress": { en: "%1 of %2", pt_BR: "%1 de %2", pt: "%1 de %2", es: "%1 de %2", fr: "%1 sur %2" },
  "offline.done": {
    en: "All the activities are available offline.",
    pt_BR: "Todas as atividades estão disponíveis offline.",
    pt: "Todas as atividades estão disponíveis offline.",
    es: "Todas las actividades están disponibles sin conexión.",
    fr: "Toutes les activités sont disponibles hors ligne.",
  },
  "offline.update": {
    en: "A new version is available (%1 to download).",
    pt_BR: "Há uma versão nova (%1 para baixar).",
    pt: "Há uma versão nova (%1 para transferir).",
    es: "Hay una versión nueva (%1 para descargar).",
    fr: "Une nouvelle version est disponible (%1 à télécharger).",
  },
  "offline.updateButton": { en: "Update", pt_BR: "Atualizar", pt: "Atualizar", es: "Actualizar", fr: "Mettre à jour" },
  "offline.remove": { en: "Remove offline data", pt_BR: "Remover dados offline", pt: "Remover dados offline", es: "Borrar datos sin conexión", fr: "Supprimer les données hors ligne" },
  "offline.error": {
    en: "Not everything could be downloaded. Check the connection and try again.",
    pt_BR: "Não foi possível baixar tudo. Verifique a conexão e tente de novo.",
    pt: "Não foi possível transferir tudo. Verifique a ligação e tente de novo.",
    es: "No se pudo descargar todo. Revisa la conexión e inténtalo de nuevo.",
    fr: "Tout n'a pas pu être téléchargé. Vérifiez la connexion et réessayez.",
  },
  "offline.retry": { en: "Try again", pt_BR: "Tentar de novo", pt: "Tentar de novo", es: "Reintentar", fr: "Réessayer" },
  "offline.noNetwork": {
    en: "No internet connection right now.",
    pt_BR: "Sem conexão com a internet no momento.",
    pt: "Sem ligação à internet neste momento.",
    es: "Sin conexión a internet en este momento.",
    fr: "Pas de connexion internet pour le moment.",
  },
  "offline.space": {
    en: "The device may not have enough free space.",
    pt_BR: "Pode faltar espaço livre no aparelho.",
    pt: "Pode faltar espaço livre no aparelho.",
    es: "Puede que falte espacio libre en el dispositivo.",
    fr: "L'appareil n'a peut-être pas assez d'espace libre.",
  },
  loading: { en: "Loading…", pt_BR: "Carregando…", pt: "A carregar…", es: "Cargando…", fr: "Chargement…" },
};

let strings: Record<string, Translated> = { ...LOCAL };
let locales: string[] = ["en"];
let current = "en";

export async function initI18n(base: string): Promise<void> {
  const res = await fetch(`${base}ui-strings.json`);
  const json = (await res.json()) as { locales: string[]; pluralRules?: Record<string, string>; strings: Record<string, Translated> };
  locales = json.locales;
  pluralRules = json.pluralRules ?? {};
  strings = { ...json.strings, ...LOCAL };
  setLocale(load<string | null>("locale", null) ?? detectLocale());
}

/** Maps browser languages ("pt-BR", "zh-Hans-CN") onto GCompris locale codes ("pt_BR", "zh_CN"). */
export function matchLocale(wanted: readonly string[], available: readonly string[]): string {
  for (const w of wanted) {
    const norm = w.replace("-", "_");
    const exact = available.find((a) => a.toLowerCase() === norm.toLowerCase());
    if (exact) return exact;
    const [lang, region] = norm.split("_");
    if (lang === "zh") {
      const zh = /TW|HK|Hant/i.test(w) ? "zh_TW" : "zh_CN";
      if (available.includes(zh)) return zh;
    }
    const base = available.find((a) => a.toLowerCase() === lang.toLowerCase());
    if (base) return base;
    const sibling = available.find((a) => a.split("_")[0] === lang && (!region || a !== lang));
    if (sibling) return sibling;
  }
  return "en";
}

function detectLocale(): string {
  return matchLocale(navigator.languages?.length ? navigator.languages : [navigator.language], locales);
}

type ActivityTexts = Record<string, Record<string, string> & { levels?: Record<string, string> }>;
const loadedTexts = new Set<string>();

/**
 * Activity texts other than English live in i18n/activities/<locale>.json;
 * this merges the current locale (and its base language, e.g. "pt" for "pt_BR")
 * into the Translated maps of `activities`.
 */
export async function loadActivityTexts(base: string, activities: ActivityInfo[]): Promise<void> {
  const wanted = [...new Set([current.split(/[_@]/)[0], current])].filter((l) => l !== "en" && !loadedTexts.has(l));
  await Promise.all(
    wanted.map(async (locale) => {
      loadedTexts.add(locale);
      let data: ActivityTexts;
      try {
        const res = await fetch(`${base}i18n/activities/${locale}.json`);
        if (!res.ok) return;
        data = await res.json();
      } catch {
        loadedTexts.delete(locale); // retry later (offline)
        return;
      }
      for (const a of activities) {
        const t = data[a.id];
        if (!t) continue;
        for (const [field, value] of Object.entries(t)) {
          if (field === "levels") continue;
          const target = (a as unknown as Record<string, Translated | undefined>)[field];
          if (target && typeof value === "string") target[locale] = value;
        }
        for (const [i, value] of Object.entries(t.levels ?? {})) {
          const lv = a.levels[Number(i)];
          if (lv?.objective) lv.objective[locale] = value;
        }
      }
    }),
  );
}

export function getLocale(): string {
  return current;
}

export function getLocales(): string[] {
  return locales;
}

export function setLocale(locale: string): void {
  current = locales.includes(locale) ? locale : "en";
  save("locale", current);
  const lang = current.split("@")[0].replace("_", "-");
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.has(lang.split("-")[0]) ? "rtl" : "ltr";
}

/** Picks the current locale's text, falling back to the base language, then English. */
export function tr(value: Translated | undefined): string {
  if (!value) return "";
  return value[current] ?? value[current.split(/[_@]/)[0]] ?? value.en ?? "";
}

export function t(key: string): string {
  return tr(strings[key]) || key;
}

let pluralRules: Record<string, string> = {};
const pluralFns = new Map<string, (n: number) => number>();

/**
 * qsTr("%n minute(s)", "", n): the plural form for n of a "forms" string
 * (forms separated by \u0001), with "%n" replaced.
 */
export function tn(key: string, n: number): string {
  const value = strings[key];
  const loc = value?.[current] ? current : value?.[current.split(/[_@]/)[0]] ? current.split(/[_@]/)[0] : "en";
  const forms = (tr(value) || key).split("\u0001");
  let fn = pluralFns.get(loc);
  if (!fn) {
    const formula = pluralRules[loc] ?? "n != 1";
    try {
      fn = new Function("n", `return Number(${formula});`) as (n: number) => number;
    } catch {
      fn = (x) => Number(x !== 1);
    }
    pluralFns.set(loc, fn);
  }
  return (forms[fn(n)] ?? forms.at(-1)!).replace("%n", String(n));
}

export function localeName(locale: string): string {
  const tag = locale.split("@")[0].replace("_", "-");
  try {
    const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag);
    const suffix = locale.includes("@") ? ` (${locale.split("@")[1]})` : "";
    return name ? name.charAt(0).toLocaleUpperCase(tag) + name.slice(1) + suffix : locale;
  } catch {
    return locale;
  }
}
