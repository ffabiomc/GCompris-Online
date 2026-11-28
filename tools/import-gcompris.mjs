#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Imports activities from an upstream GCompris checkout (KDE/gcompris) into
// this web port: converts ActivityInfo.qml and resource/<level>/Data.qml to
// JSON, extracts the translations used from poqm/<locale>/gcompris_qt.po and
// copies the assets the activities need.
//
// Usage: node tools/import-gcompris.mjs <path-to-gcompris-checkout>

import fs from "node:fs";
import path from "node:path";

const src = process.argv[2];
if (!src || !fs.existsSync(path.join(src, "src/activities"))) {
  console.error("Usage: node tools/import-gcompris.mjs <path-to-gcompris-checkout>");
  process.exit(1);
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "public/gcompris");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "tools/import-manifest.json"), "utf8"));

// ---------------------------------------------------------------- .po parsing
function unquote(s) {
  return JSON.parse(s.replace(/\\'/g, "'"));
}
function parsePo(file) {
  const map = new Map();
  const text = fs.readFileSync(file, "utf8");
  for (const block of text.split(/\n\s*\n/)) {
    if (/^#~/m.test(block) && !/^msgid/m.test(block)) continue;
    let ctx = "", id = "", str = "", cur = null, fuzzy = /^#,.*fuzzy/m.test(block);
    for (const line of block.split("\n")) {
      let m;
      if ((m = line.match(/^msgctxt (".*")$/))) { cur = "ctx"; ctx = unquote(m[1]); }
      else if ((m = line.match(/^msgid (".*")$/))) { cur = "id"; id = unquote(m[1]); }
      else if ((m = line.match(/^msgstr (".*")$/))) { cur = "str"; str = unquote(m[1]); }
      else if ((m = line.match(/^(".*")$/)) && cur) {
        const v = unquote(m[1]);
        if (cur === "ctx") ctx += v; else if (cur === "id") id += v; else str += v;
      } else if (!line.startsWith("#")) cur = null;
    }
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
  return m.get(`${ctx}|${id}`) ?? m.get(`*${id}`);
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
  let depth = 0, key = null, buf = "";
  for (const line of inner.split("\n")) {
    const m = depth === 0 && line.match(/^\s*([A-Za-z_]\w*)\s*:\s?(.*)$/);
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
function evalTr(expr, ctx, locale) {
  const qsTr = (s) => (locale ? lookup(locale, ctx, s) ?? s : s);
  return new Function("qsTr", `"use strict"; return (${expr});`)(qsTr);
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

  for (const level of plain(p.levels) ?? []) {
    const d = qmlProperties(path.join(dir, "resource", level, "Data.qml"));
    const data = {
      objective: translated(d.objective, "Data"),
      difficulty: plain(d.difficulty),
      data: plain(d.data),
    };
    const rel = `activities/${act.id}/levels/${level}.json`;
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    fs.writeFileSync(path.join(out, rel), JSON.stringify(data, null, 2) + "\n");
    info.levels.push({ id: level, file: rel, objective: data.objective, difficulty: data.difficulty });
  }
  for (const a of act.assets ?? []) {
    const from = path.join(src, a.from);
    if (fs.statSync(from).isDirectory()) {
      // Top-level files only: level folders hold Data.qml, already converted.
      for (const f of fs.readdirSync(from).sort()) {
        if (fs.statSync(path.join(from, f)).isFile() && !f.endsWith(".qml")) copy(`${a.from}/${f}`, `${a.to}/${f}`);
      }
    } else copy(a.from, a.to);
  }
  activities.push(info);
  console.log(`  ${act.id}: ${info.levels.length} levels`);
}
fs.writeFileSync(path.join(out, "activities.json"), JSON.stringify(activities, null, 2) + "\n");

// ----------------------------------------------------------- core assets/UI
for (const a of manifest.coreAssets) copy(a, a.replace(/^src\//, ""));

const ui = {};
for (const [key, { ctx, msgid }] of Object.entries(manifest.uiStrings)) {
  ui[key] = { en: msgid };
  for (const l of locales) {
    const v = lookup(l, ctx, msgid);
    if (v && v !== msgid) ui[key][l] = v;
  }
}
fs.writeFileSync(path.join(out, "ui-strings.json"), JSON.stringify({ locales: ["en", ...locales], strings: ui }, null, 2) + "\n");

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
for (const id of [...licensesUsed].sort()) fs.copyFileSync(path.join(src, "LICENSES", `${id}.txt`), path.join(licDir, `${id}.txt`));
const md = ["# Créditos dos assets", "", "Gerado por `tools/import-gcompris.mjs` a partir do `REUSE.toml` do GCompris. Não edite à mão.", "", "| Arquivo | Licença | Autoria |", "|---|---|---|"];
for (const c of credits) md.push(`| \`${c.file}\` | ${c.license} | ${c.copyright.join("; ")}${c.comment ? ` (${c.comment})` : ""} |`);
fs.writeFileSync(path.join(root, "ASSETS.md"), md.join("\n") + "\n");
console.log(`Imported ${activities.length} activities, ${locales.length} locales, ${credits.length} credited assets.`);
