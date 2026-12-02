#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Imports activities from an upstream GCompris checkout (KDE/gcompris) into
// this web port: converts ActivityInfo.qml and resource/<level>/Data.qml to
// JSON, extracts the translations used from poqm/<locale>/gcompris_qt.po and
// copies the assets the activities need.
//
// Usage: node tools/import-gcompris.mjs <path-to-gcompris-checkout> [--voices <dir>]
//
// --voices: an extracted GCompris voices package (the folder holding one
// sub-folder per locale, e.g. voices-ogg/pt_BR/alphabet/U0037.ogg). Only the
// files listed in import-manifest.json "voices" are copied.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const args = process.argv.slice(2);
const voicesArg = args.indexOf("--voices");
const voicesDir = voicesArg >= 0 ? args.splice(voicesArg, 2)[1] : null;
const src = args[0];
if (!src || !fs.existsSync(path.join(src, "src/activities"))) {
  console.error("Usage: node tools/import-gcompris.mjs <path-to-gcompris-checkout> [--voices <dir>]");
  process.exit(1);
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "public/gcompris");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "tools/import-manifest.json"), "utf8"));

// Qt's QString::arg, used in some upstream expressions: qsTr("%1x%2 grids.").arg(6).arg(6)
// replaces the lowest-numbered %N each time.
Object.defineProperty(String.prototype, "arg", {
  value: function (v) {
    const nums = [...this.matchAll(/%(\d+)/g)].map((m) => Number(m[1]));
    if (!nums.length) return String(this);
    const low = Math.min(...nums);
    return this.replaceAll(`%${low}`, String(v));
  },
});

// ---------------------------------------------------------------- .po parsing
function unquote(s) {
  return JSON.parse(s.replace(/\\'/g, "'"));
}
function parsePo(file) {
  const map = new Map();
  const text = fs.readFileSync(file, "utf8");
  // Plural forms (msgstr[N]) and the header's Plural-Forms formula.
  map.plurals = new Map();
  // The header (first entry) may split Plural-Forms over several lines.
  const header = (text.split(/\n\s*\n/).find((b) => /^msgid ""$/m.test(b)) ?? "")
    .split("\n").filter((l) => /^(msgstr )?"/.test(l)).map((l) => unquote(l.replace(/^msgstr /, ""))).join("");
  const formula = header.match(/plural=([^;\n]+)/)?.[1];
  map.pluralFormula = formula ?? "n != 1";
  map.pluralIndex = formula ? new Function("n", `return Number(${formula});`) : (n) => Number(n !== 1);
  // Obsolete entries (#~), kept apart: a fallback for strings that the
  // upstream sources still use but the catalogue has marked obsolete.
  map.obsolete = new Map();
  for (const block of text.split(/\n\s*\n/)) {
    if (/^#~ msgid/m.test(block) && !/^msgid/m.test(block)) {
      const lines = block.split("\n").filter((l) => l.startsWith("#~ ")).map((l) => l.slice(3));
      let ctx = "", id = "", str = "", cur = null;
      for (const line of lines) {
        let m;
        if ((m = line.match(/^msgctxt (".*")$/))) { cur = "ctx"; ctx = unquote(m[1]); }
        else if ((m = line.match(/^msgid (".*")$/))) { cur = "id"; id = unquote(m[1]); }
        else if ((m = line.match(/^msgstr (".*")$/))) { cur = "str"; str = unquote(m[1]); }
        else if ((m = line.match(/^(".*")$/)) && cur) {
          const v = unquote(m[1]);
          if (cur === "ctx") ctx += v; else if (cur === "id") id += v; else str += v;
        } else cur = null;
      }
      if (id && str && !/^#~?,.*fuzzy/m.test(block)) map.obsolete.set(`${ctx}${id}`, str);
      continue;
    }
    if (/^#~/m.test(block) && !/^msgid/m.test(block)) continue;
    let ctx = "", id = "", str = "", cur = null, fuzzy = /^#,.*fuzzy/m.test(block);
    const forms = [];
    for (const line of block.split("\n")) {
      let m;
      if ((m = line.match(/^msgctxt (".*")$/))) { cur = "ctx"; ctx = unquote(m[1]); }
      else if ((m = line.match(/^msgid (".*")$/))) { cur = "id"; id = unquote(m[1]); }
      else if ((m = line.match(/^msgid_plural (".*")$/))) { cur = "plural"; }
      else if ((m = line.match(/^msgstr (".*")$/))) { cur = "str"; str = unquote(m[1]); }
      else if ((m = line.match(/^msgstr\[(\d+)\] (".*")$/))) { cur = Number(m[1]); forms[cur] = unquote(m[2]); }
      else if ((m = line.match(/^(".*")$/)) && cur !== null) {
        const v = unquote(m[1]);
        if (cur === "ctx") ctx += v; else if (cur === "id") id += v; else if (cur === "str") str += v;
        else if (typeof cur === "number") forms[cur] += v;
      } else if (!line.startsWith("#")) cur = null;
    }
    if (id && forms.length && forms.every(Boolean) && !fuzzy) map.plurals.set(`${ctx}${id}`, forms);
    if (!id || !str || fuzzy) continue;
    map.set(`${ctx}${id}`, str);
    if (!map.has(`*${id}`)) map.set(`*${id}`, str);
  }
  return map;
}
const locales = fs.readdirSync(path.join(src, "poqm"))
  .filter((l) => fs.existsSync(path.join(src, "poqm", l, "gcompris_qt.po")))
  .sort();
const po = Object.fromEntries(locales.map((l) => [l, parsePo(path.join(src, "poqm", l, "gcompris_qt.po"))]));

function lookup(locale, ctx, id) {
  const m = po[locale];
  // ctx may carry a disambiguation: "ColorSelector|color hue"
  const key = ctx.includes("|") ? `${ctx}${id}` : `${ctx}|${id}`;
  return m.get(key) ?? m.get(`*${id}`) ?? m.obsolete.get(key);
}

// ------------------------------------------------------- QML property parsing
// Reads the top-level `key: expression` properties of a simple QML object
// (ActivityInfo { ... } or Data { ... }), skipping comments.
function qmlProperties(file) {
  const lines = fs.readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !/^\s*\/\//.test(l));
  const body = lines.join("\n");
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  const inner = body.slice(start + 1, end);
  const props = {};
  let depth = 0, key = null, buf = "", fn = 0;
  for (const line of inner.split("\n")) {
    // QML functions (Data.qml helpers such as `function g(value: int) : string`)
    // are kept as "$fn<n>" entries.
    if (depth === 0 && /^\s*function\s/.test(line)) {
      if (key) props[key] = buf.trim();
      key = `$fn${fn++}`;
      buf = line;
      for (const ch of line.replace(/"(?:[^"\\]|\\.)*"/g, "")) {
        if (ch === "[" || ch === "{" || ch === "(") depth++;
        if (ch === "]" || ch === "}" || ch === ")") depth--;
      }
      continue;
    }
    const m = depth === 0 && line.match(/^\s*(?:readonly\s+)?(?:property\s+[\w<>]+\s+)?([A-Za-z_]\w*)\s*:\s?(.*)$/);
    if (m) {
      if (key) props[key] = buf.trim();
      key = m[1]; buf = m[2];
    } else if (key) buf += "\n" + line;
    for (const ch of line.replace(/"(?:[^"\\]|\\.)*"/g, "")) {
      if (ch === "[" || ch === "{" || ch === "(") depth++;
      if (ch === "]" || ch === "}" || ch === ")") depth--;
    }
  }
  if (key) props[key] = buf.trim();
  return props;
}

// Evaluates an expression such as qsTr("a") + ("<br>") + qsTr("b") once in
// English and once per locale. Upstream QML is the only input here.
// QML string literals may span lines (the newline is part of the string).
function jsLiterals(expr) {
  return expr.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/gs, (m) => m.replace(/\r?\n/g, "\\n"));
}
function evalTr(expr, ctx, locale) {
  const qsTr = (s) => (locale ? lookup(locale, ctx, s) ?? s : s);
  // core.js helpers used in some objectives.
  const tag = (locale ?? "en").split("@")[0].replace("_", "-");
  const Core = {
    convertNumberToLocaleString: (n) => {
      try {
        return new Intl.NumberFormat(tag).format(n);
      } catch {
        return String(n);
      }
    },
  };
  return new Function("qsTr", "Core", `"use strict"; return (${jsLiterals(expr)});`)(qsTr, Core);
}
function translated(expr, ctx) {
  if (!expr || !/qsTr/.test(expr)) return expr ? { en: evalTr(expr, ctx) } : undefined;
  const result = { en: evalTr(expr, ctx) };
  for (const l of locales) {
    const v = evalTr(expr, ctx, l);
    if (v !== result.en) result[l] = v;
  }
  return result;
}
// For nested data (board "levels" arrays): every qsTr("x") becomes a
// translation map { en, pt_BR, ... } in place.
function translatedDeep(expr, ctx) {
  if (expr === undefined) return undefined;
  const marker = (s) => ({ $tr: s });
  const value = new Function("qsTr", `"use strict"; return (${expr});`)(marker);
  const walk = (v) => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      if (typeof v.$tr === "string") {
        const t = { en: v.$tr };
        for (const l of locales) {
          const x = lookup(l, ctx, v.$tr);
          if (x && x !== v.$tr) t[l] = x;
        }
        return t;
      }
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    }
    return v;
  };
  return walk(value);
}
function plain(expr) {
  return expr === undefined ? undefined : new Function(`"use strict"; return (${expr});`)();
}

// ------------------------------------------------------------------- copying
const copied = [];
function copy(rel, destRel = rel) {
  copied.push(rel);
  const from = path.join(src, rel);
  const to = path.join(out, destRel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// ---------------------------------------------------------- memory datasets
// Upstream memory datasets are JS files (memorydataset.js, dataset.js) or
// Data.qml files whose properties call math_util.js. They are evaluated here
// with stubs: qsTr → translation marker, Memory.getAddTable(n) → generator
// marker (tables are generated at runtime so their order stays random),
// GCompris.ApplicationInfo.getAudioFilePath → identity.
const memoryStubs = {
  // .arg() on a translation marker is applied to every locale's text.
  qsTr: (s) => {
    const marker = { $tr: s, args: [] };
    Object.defineProperty(marker, "arg", { value: (v) => { const m = memoryStubs.qsTr(s); m.args = [...marker.args, v]; return m; } });
    return marker;
  },
  Memory: new Proxy({}, { get: (_, name) => (table) => ({ $gen: name, table }) }),
  GCompris: { ApplicationInfo: { getAudioFilePath: (s) => s } },
  Core: {
    shuffle: (a) => a,
    // Port of core.js getSoundFilenamForChar.
    getSoundFilenamForChar: (c) =>
      [...c.toLowerCase()].map((x) => "U" + x.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")).join("") + ".$CA",
  },
};
function memoryValue(v, ctx) {
  if (Array.isArray(v)) return v.map((x) => memoryValue(x, ctx));
  if (typeof v === "string") {
    const voice = v.match(/^voices-\$CA\/\$LOCALE\/(.+)\.\$CA$/);
    if (voice) return { voice: voice[1] };
    if (v.startsWith("qrc:/gcompris/")) {
      let rel = v.replace(/^qrc:\/gcompris\//, "").replace(/\$CA/g, "ogg");
      // A directory prefix is only rewritten; a few upstream paths name a
      // file that does not exist (e.g. alphabets.webm for alphabets.webp).
      if (rel.endsWith("/")) return rel.replace(/^src\//, "");
      if (!fs.existsSync(path.join(src, rel))) {
        const alt = rel.replace(/\.webm$/, ".webp");
        if (alt !== rel && fs.existsSync(path.join(src, alt))) rel = alt;
        else {
          console.warn(`  missing ${rel}`);
          return rel.replace(/^src\//, "");
        }
      }
      copy(rel, rel.replace(/^src\//, ""));
      return rel.replace(/^src\//, "");
    }
    return v;
  }
  if (v && typeof v === "object") {
    if (typeof v.$tr === "string") return translateMarker(v.$tr, ctx, v.args);
    if (v.$gen) return { generator: v.$gen, table: v.table };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, memoryValue(x, ctx)]));
  }
  return v;
}
function translateMarker(msgid, ctx, args = []) {
  const fill = (x) => args.reduce((acc, a) => acc.arg(a), x);
  const t = { en: fill(msgid) };
  for (const l of locales) {
    const x = lookup(l, ctx, msgid);
    if (x && x !== msgid) t[l] = fill(x);
  }
  return t;
}
function evalMemoryJs(rel) {
  const code = fs
    .readFileSync(path.join(src, rel), "utf8")
    .split("\n")
    .filter((l) => !/^\s*\.(pragma|import)\b/.test(l))
    .join("\n");
  const s = memoryStubs;
  const value = new Function("qsTr", "Memory", "GCompris", "Core", "ApplicationInfo", `${code}\nreturn typeof get === "function" ? get() : dataset;`)(s.qsTr, s.Memory, s.GCompris, s.Core, s.GCompris.ApplicationInfo);
  return memoryValue(value, path.basename(rel, ".js"));
}
/** Top-level `var`s of an upstream .pragma library JS file, as an object. */
function evalJsLibrary(file) {
  const code = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => !/^\s*\.(pragma|import)\b/.test(l))
    .join("\n");
  const names = [...code.matchAll(/^var\s+(\w+)/gm)].map((m) => m[1]);
  const s = memoryStubs;
  // Qt.createComponent and friends: unused by the data, stubbed out
  const Qt = new Proxy({}, { get: () => () => null });
  return new Function("qsTr", "Memory", "GCompris", "Core", "Qt", `${code}\nreturn { ${names.join(", ")} };`)(s.qsTr, s.Memory, s.GCompris, s.Core, Qt);
}
function evalMemoryDataQml(file) {
  const props = qmlProperties(file);
  const scope = {};
  const s = memoryStubs;
  // `import "../../../money/moneyConstants.js" as MoneyConstants` (Memory stays a stub).
  for (const m of fs.readFileSync(file, "utf8").matchAll(/^import\s+"([^"]+\.js)"\s+as\s+(\w+)/gm)) {
    if (m[2] in s || (m[1].startsWith("qrc:") && !m[1].startsWith("qrc:/gcompris/src/activities/"))) continue;
    scope[m[2]] = evalJsLibrary(m[1].startsWith("qrc:") ? path.join(src, m[1].slice("qrc:/gcompris/".length)) : path.resolve(path.dirname(file), m[1]));
  }
  for (const [key, expr] of Object.entries(props)) {
    if (!key.startsWith("$fn")) continue;
    // `function g(value: int) : string { … }` → plain JS, defined in the scope.
    const js = expr.replace(/\(([^)]*)\)\s*(?::\s*[\w<>]+)?\s*\{/, (_, params) => `(${params.replace(/:\s*[\w<>]+/g, "")}) {`);
    const name = js.match(/function\s+(\w+)/)[1];
    scope[name] = new Function("scope", "qsTr", "Memory", "GCompris", "Core", `with (scope) { return (${js}); }`)(scope, s.qsTr, s.Memory, s.GCompris, s.Core);
  }
  // Data entries may refer to the objective ("title": objective): give them a marker.
  if (props.objective) scope.objective = new Function("qsTr", `return (${jsLiterals(props.objective)});`)(s.qsTr);
  for (const [key, expr] of Object.entries(props)) {
    if (key === "objective" || key.startsWith("$fn")) continue;
    // `with` gives later properties access to earlier ones (texts.slice(0, 2)).
    scope[key] = new Function("scope", "qsTr", "Memory", "GCompris", "Core", `with (scope) { return (${expr}); }`)(scope, s.qsTr, s.Memory, s.GCompris, s.Core);
  }
  return {
    objective: translated(props.objective, "Data"),
    difficulty: scope.difficulty,
    data: memoryValue(scope.data, "Data"),
  };
}

// ------------------------------------------------- circuit tutorials
// digital_electricity / analog_electricity TutorialDataset.qml: a QtObject
// whose properties refer to each other. qsTr() gives tokens so that
// concatenations survive; `result` functions become truth tables.
function importCircuitDataset(act, info) {
  const file = path.join(src, act.circuitDataset);
  const props = qmlProperties(file);
  const tok = (s) => `\u0001${s}\u0002`;
  const scope = {};
  for (const [key, expr] of Object.entries(props)) {
    if (key.startsWith("$fn")) continue;
    scope[key] = new Function("scope", "qsTr", `with (scope) { return (${expr}); }`)(scope, tok);
  }
  const ctx = path.basename(file, ".qml");
  const walk = (v) => {
    if (typeof v === "function") {
      const n = v.length;
      return Array.from({ length: 1 << n }, (_, i) => Number(v(...Array.from({ length: n }, (_, k) => (i >> (n - 1 - k)) & 1))));
    }
    if (Array.isArray(v)) return v.map(walk);
    if (typeof v === "string" && v.includes("\u0001")) {
      const t = {};
      for (const l of ["en", ...locales]) {
        let changed = false;
        const text = v.replace(/\u0001([\s\S]*?)\u0002/g, (_, id) => {
          const x = l === "en" ? null : lookup(l, ctx, id);
          if (x && x !== id) changed = true;
          return x || id;
        });
        if (l === "en" || changed) t[l] = text;
      }
      return t;
    }
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  // components are written once, and referred to by their QML file
  const components = {};
  for (const c of scope.componentList) components[c.componentSource] = walk(c);
  const ref = (list) => list.map((c) => c.componentSource);
  const levels = scope.tutorialLevels.map((l) =>
    walk({ ...l, inputComponentList: ref(l.inputComponentList), playAreaComponentList: ref(l.playAreaComponentList), type: [].concat(l.type)[0] }),
  );
  const data = { components, componentList: ref(scope.componentList), problemType: scope.problemType, tutorialLevels: levels };
  const rel = `activities/${act.id}/tutorial.json`;
  fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
  fs.writeFileSync(path.join(out, rel), JSON.stringify(data) + "\n");
  info.tutorial = rel;
}

// ------------------------------------------------- explore_* boards
// resource/board/board<n>.qml: QtObject properties (backgroundImage, tab,
// instructions), evaluated with the same stubs; images and sounds are copied.
function importExploreBoards(act, info) {
  const dir = path.join(src, "src/activities", act.id, "resource/board");
  const files = fs.readdirSync(dir).filter((f) => /^board\d+\.qml$/.test(f)).sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5)));
  info.boards = files.map((f) => {
    const props = qmlProperties(path.join(dir, f));
    const scope = {};
    const s = memoryStubs;
    for (const [key, expr] of Object.entries(props)) {
      scope[key] = new Function("scope", "qsTr", "Memory", "GCompris", "Core", `with (scope) { return (${expr}); }`)(scope, s.qsTr, s.Memory, s.GCompris, s.Core);
    }
    const board = memoryValue(scope, f.replace(/\.qml$/, ""));
    const rel = `activities/${act.id}/boards/${f.replace(/\.qml$/, ".json")}`;
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    fs.writeFileSync(path.join(out, rel), JSON.stringify(board) + "\n");
    return [rel];
  });
}

// -------------------------------------------------- babymatch-style boards
// resource/board/board<level>_<sub>.qml → activities/<id>/boards/*.json, plus
// every image they use. .svgz is decompressed: static hosts serve it without
// Content-Encoding, which browsers cannot display.
function webName(file) {
  return file.replace(/\.svgz$/, ".svg");
}
function copyImage(rel, destRel) {
  copied.push(rel);
  const to = path.join(out, webName(destRel));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const data = fs.readFileSync(path.join(src, rel));
  fs.writeFileSync(to, rel.endsWith(".svgz") ? zlib.gunzipSync(data) : data);
}
function importBoards(act, info) {
  const boardDir = path.join(src, "src/activities", act.id, "resource/board");
  const imagesFrom = act.boards.imagesFrom ?? act.id;
  const byLevel = new Map();
  for (const f of fs.readdirSync(boardDir)) {
    const m = f.match(/^board(\d+)_(\d+)\.qml$/);
    if (!m) continue;
    const [level, sub] = [Number(m[1]), Number(m[2])];
    const p = qmlProperties(path.join(boardDir, f));
    const ctx = f.replace(/\.qml$/, "");
    const board = {
      instruction: translated(p.instruction, ctx),
      numberOfSubLevel: plain(p.numberOfSubLevel),
      levels: translatedDeep(p.levels, ctx).map((item) => {
        const out = { ...item };
        for (const k of ["x", "y", "width", "height", "dropAreaSize"]) if (out[k] !== undefined) out[k] = Number(out[k]);
        if (out.pixmapfile) {
          copyImage(`src/activities/${imagesFrom}/resource/${out.pixmapfile}`, `activities/${imagesFrom}/resource/${out.pixmapfile}`);
          out.pixmapfile = webName(out.pixmapfile);
        }
        if (out.soundFile) {
          // "voices-$CA/$LOCALE/geography/europe.$CA" → voice path "geography/europe"
          const v = out.soundFile.match(/^voices-\$CA\/\$LOCALE\/(.+)\.\$CA$/);
          out.voice = v ? v[1] : undefined;
          delete out.soundFile;
        }
        return out;
      }),
    };
    const rel = `activities/${act.id}/boards/${ctx}.json`;
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    fs.writeFileSync(path.join(out, rel), JSON.stringify(board) + "\n");
    if (!byLevel.has(level)) byLevel.set(level, []);
    byLevel.get(level)[sub] = rel;
  }
  if (act.boards.fromData) {
    // useMultipleDataset upstream: each Data.qml entry lists the board files
    // of one level (its sub-levels), e.g. "qrc:/.../board/board5_0.qml".
    const rel = (qrc) => `activities/${act.id}/boards/${path.basename(qrc, ".qml")}.json`;
    info.boards = info.levels.flatMap((l) => {
      const data = JSON.parse(fs.readFileSync(path.join(out, l.file), "utf8")).data;
      return data.map((files) => files.map(rel));
    });
    for (const f of info.boards.flat()) if (!fs.existsSync(path.join(out, f))) throw new Error(`${act.id}: missing ${f}`);
  } else {
    info.boards = [...byLevel.keys()].sort((a, b) => a - b).map((k) => byLevel.get(k));
  }
  info.options.imagesBase = `activities/${imagesFrom}/resource/`;
}

// ---------------------------------------------------------------- activities
fs.rmSync(out, { recursive: true, force: true });
const activities = [];
for (const act of manifest.activities) {
  const dir = path.join(src, "src/activities", act.id);
  const p = qmlProperties(path.join(dir, "ActivityInfo.qml"));
  const info = {
    id: act.id,
    engine: act.engine,
    options: act.options ?? {},
    difficulty: plain(p.difficulty),
    icon: `activities/${plain(p.icon)}`,
    author: plain(p.author)?.replace(/&lt;/g, "<").replace(/&gt;/g, ">"),
    title: translated(p.title, "ActivityInfo"),
    description: translated(p.description, "ActivityInfo"),
    goal: translated(p.goal, "ActivityInfo"),
    prerequisite: translated(p.prerequisite, "ActivityInfo"),
    manual: translated(p.manual, "ActivityInfo"),
    credit: translated(p.credit, "ActivityInfo"),
    section: plain(p.section),
    levels: [],
  };
  copy(`src/activities/${plain(p.icon)}`, info.icon);

  if (act.datasetQml) {
    // A QtObject dataset (e.g. family/FamilyDataset.qml): one level per entry
    // of one of its list properties; with `files`, the entries of every file
    // in turn (e.g. the categorization boards).
    const files = act.datasetQml.files ?? [act.datasetQml.file];
    let n = 0;
    for (const f of files) {
      const file = path.join(src, f);
      const props = qmlProperties(file);
      const scope = {};
      const st = memoryStubs;
      for (const [key, expr] of Object.entries(props)) {
        if (key.startsWith("$fn")) continue;
        scope[key] = new Function("scope", "qsTr", "Memory", "GCompris", "Core", `with (scope) { return (${jsLiterals(expr)}); }`)(scope, st.qsTr, st.Memory, st.GCompris, st.Core);
      }
      memoryValue(scope[act.datasetQml.property], path.basename(file, ".qml")).forEach((entry) => {
        const rel = `activities/${act.id}/levels/${++n}.json`;
        fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
        fs.writeFileSync(path.join(out, rel), JSON.stringify({ data: [entry] }) + "\n");
        info.levels.push({ id: String(n), file: rel });
      });
    }
  }
  if (act.datasetJs) {
    // One level per dataset entry (upstream: activity.dataset from a JS file).
    // datasetSingle: the whole dataset is one level (a story, not levels).
    const entries = evalMemoryJs(act.datasetJs);
    (act.datasetSingle ? [entries] : entries).forEach((entry, i) => {
      const rel = `activities/${act.id}/levels/${i + 1}.json`;
      fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
      fs.writeFileSync(path.join(out, rel), JSON.stringify({ data: [entry] }) + "\n");
      info.levels.push({ id: String(i + 1), file: rel });
    });
  }
  // `levels` in the manifest overrides ActivityInfo's (ordering_chronology
  // ships its example levels disabled upstream).
  for (const level of act.datasetQml ? [] : (act.levels ?? plain(p.levels) ?? [])) {
    const levelFile = path.join(dir, "resource", level, "Data.qml");
    const d = act.engine === "memory" || act.evalData ? null : qmlProperties(levelFile);
    const data = d
      ? { objective: translated(d.objective, "Data"), difficulty: plain(d.difficulty), data: plain(d.data) }
      : evalMemoryDataQml(levelFile);
    const rel = `activities/${act.id}/levels/${level}.json`;
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    fs.writeFileSync(path.join(out, rel), JSON.stringify(data, null, 2) + "\n");
    info.levels.push({ id: level, file: rel, objective: data.objective, difficulty: data.difficulty });
  }
  if (act.boards) importBoards(act, info);
  if (act.circuitDataset) importCircuitDataset(act, info);
  if (act.explore) importExploreBoards(act, info);
  for (const a of act.assets ?? []) {
    const from = path.join(src, a.from);
    if (fs.statSync(from).isDirectory()) {
      // Top-level files only: level folders hold Data.qml, already converted.
      for (const f of fs.readdirSync(from).sort()) {
        // Not data files: QML (already converted), scripts and notes for translators.
        if (fs.statSync(path.join(from, f)).isFile() && !/\.(qml|py)$/.test(f) && f.includes(".")) copy(`${a.from}/${f}`, `${a.to}/${f}`);
      }
    } else copy(a.from, a.to);
  }
  activities.push(info);
  console.log(`  ${act.id}: ${info.levels.length} levels`);
}
// Split activity texts by locale: activities.json keeps English only and
// i18n/activities/<locale>.json holds the rest, so a browser downloads only
// its own language (the full file was ~2 MB with 64 languages).
const TEXT_FIELDS = ["title", "description", "goal", "prerequisite", "manual", "credit"];
const perLocale = {};
const keepEnglish = (t, put) => {
  if (!t || typeof t !== "object") return t;
  for (const [l, v] of Object.entries(t)) if (l !== "en") put(l, v);
  return { en: t.en };
};
for (const a of activities) {
  for (const f of TEXT_FIELDS) {
    a[f] = keepEnglish(a[f], (l, v) => (((perLocale[l] ??= {})[a.id] ??= {})[f] = v));
  }
  a.levels.forEach((lv, i) => {
    lv.objective = keepEnglish(lv.objective, (l, v) => ((((perLocale[l] ??= {})[a.id] ??= {}).levels ??= {})[i] = v));
  });
}
const i18nDir = path.join(out, "i18n/activities");
fs.mkdirSync(i18nDir, { recursive: true });
for (const [l, data] of Object.entries(perLocale)) fs.writeFileSync(path.join(i18nDir, `${l}.json`), JSON.stringify(data) + "\n");
fs.writeFileSync(path.join(out, "activities.json"), JSON.stringify(activities) + "\n");

// ----------------------------------------------------------- core assets/UI
for (const a of manifest.coreAssets) copy(a, a.replace(/^src\//, ""));

const ui = {};
const pluralRules = {};
for (const [key, { ctx, msgid, plural, forms }] of Object.entries(manifest.uiStrings)) {
  if (forms) {
    // qsTr("…%n…", "", n) for any n: every form, separated by \u0001, picked at
    // run time with the language's Plural-Forms formula (pluralRules).
    ui[key] = { en: `${msgid}\u0001${forms}` };
    for (const l of locales) {
      const f = po[l].plurals.get(ctx.includes("|") ? `${ctx}${msgid}` : `${ctx}|${msgid}`);
      if (f) {
        ui[key][l] = f.join("\u0001");
        pluralRules[l] = po[l].pluralFormula;
      }
    }
    continue;
  }
  if (plural) {
    // qsTr("…%n…", "", n): one string per n from 1 to PLURAL_MAX ("key|n"),
    // chosen with each language's Plural-Forms; "%n" is left to replace.
    for (let n = 1; n <= 10; n++) {
      const k = `${key}|${n}`;
      ui[k] = { en: n === 1 ? msgid : plural };
      for (const l of locales) {
        const forms = po[l].plurals.get(`${ctx}|${msgid}`);
        if (forms) ui[k][l] = forms[po[l].pluralIndex(n)] ?? forms.at(-1);
      }
    }
    continue;
  }
  ui[key] = { en: msgid };
  for (const l of locales) {
    const v = lookup(l, ctx, msgid);
    // pt_BR keeping the English text must not fall back to pt ("C%1", not "Dó%1").
    if (v && (v !== msgid || (l.includes("_") && locales.includes(l.split("_")[0])))) ui[key][l] = v;
  }
}
fs.writeFileSync(path.join(out, "ui-strings.json"), JSON.stringify({ locales: ["en", ...locales], pluralRules, strings: ui }, null, 2) + "\n");

// -------------------------------------------------------------------- voices
const voiceIndex = {};
if (voicesDir) {
  const patterns = manifest.voices.map((g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]")}$`));
  for (const locale of fs.readdirSync(voicesDir).sort()) {
    const dir = path.join(voicesDir, locale);
    if (!fs.statSync(dir).isDirectory()) continue;
    const walk = (rel) =>
      fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((d) =>
        d.isDirectory() ? walk(path.posix.join(rel, d.name)) : [path.posix.join(rel, d.name)],
      );
    for (const file of walk("")) {
      const key = file.replace(/\.ogg$/, "");
      if (!file.endsWith(".ogg") || !patterns.some((r) => r.test(key))) continue;
      const to = path.join(out, "voices", locale, file);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(dir, file), to);
      (voiceIndex[locale] ??= []).push(key);
    }
  }
  const n = Object.values(voiceIndex).reduce((a, v) => a + v.length, 0);
  console.log(`  voices: ${n} files in ${Object.keys(voiceIndex).length} locales`);
}
fs.writeFileSync(path.join(out, "voices.json"), JSON.stringify(voiceIndex) + "\n");

// ------------------------------------------------- asset licenses (REUSE)
// Upstream declares asset licenses in REUSE.toml; the last matching
// annotation wins, as in the REUSE specification.
function parseReuse(file) {
  const annotations = [];
  let cur = null;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (line.trim() === "[[annotations]]") annotations.push((cur = {}));
    const m = cur && line.match(/^(\S+)\s*=\s*(.+)$/);
    if (m) cur[m[1]] = JSON.parse(m[2]);
  }
  return annotations.map((a) => ({ ...a, path: [a.path].flat() }));
}
function globToRegExp(glob) {
  const re = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\0").replace(/\*/g, "[^/]*").replace(/\0/g, ".*");
  return new RegExp(`^${re}$`);
}
const reuse = parseReuse(path.join(src, "REUSE.toml")).map((a) => ({ ...a, re: a.path.map(globToRegExp) }));
const credits = [];
const licensesUsed = new Set(["GPL-3.0-or-later"]);
for (const rel of [...new Set(copied)].sort()) {
  const match = reuse.filter((a) => a.re.some((r) => r.test(rel))).pop();
  if (!match) {
    console.warn(`  ! no license found for ${rel}`);
    continue;
  }
  const copyright = [match["SPDX-FileCopyrightText"]].flat().filter(Boolean);
  credits.push({ file: rel.replace(/^src\//, ""), license: match["SPDX-License-Identifier"], copyright, comment: match["SPDX-FileComment"] });
  for (const id of match["SPDX-License-Identifier"].split(/\s+(?:AND|OR)\s+/)) licensesUsed.add(id);
}
fs.writeFileSync(path.join(out, "credits.json"), JSON.stringify(credits, null, 2) + "\n");
const licDir = path.join(root, "LICENSES");
fs.rmSync(licDir, { recursive: true, force: true });
fs.mkdirSync(licDir);
// cktsim.js (analog_electricity) is ported code under the AGPL
licensesUsed.add("AGPL-3.0-only");
for (const id of [...licensesUsed].sort()) fs.copyFileSync(path.join(src, "LICENSES", `${id}.txt`), path.join(licDir, `${id}.txt`));
const md = ["# Créditos dos assets", "", "Gerado por `tools/import-gcompris.mjs` a partir do `REUSE.toml` do GCompris. Não edite à mão.", "", "| Arquivo | Licença | Autoria |", "|---|---|---|"];
for (const c of credits) md.push(`| \`${c.file}\` | ${c.license} | ${c.copyright.join("; ")}${c.comment ? ` (${c.comment})` : ""} |`);
fs.writeFileSync(path.join(root, "ASSETS.md"), md.join("\n") + "\n");
console.log(`Imported ${activities.length} activities, ${locales.length} locales, ${credits.length} credited assets.`);
