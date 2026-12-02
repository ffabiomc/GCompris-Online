import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { defineConfig, type Plugin } from "vite";

/**
 * Writes dist/offline.json: every file of the build with its size, plus a
 * version that changes when any file's content does. The "make available offline"
 * button downloads this list into the service worker cache.
 */
function offlineList(): Plugin {
  let outDir = "dist";
  return {
    name: "offline-list",
    apply: "build",
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const files: { path: string; size: number; hash?: string }[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          const st = statSync(full);
          if (st.isDirectory()) walk(full);
          else files.push({ path: relative(outDir, full).split(sep).join("/"), size: st.size });
        }
      };
      walk(outDir);
      const list = files
        .filter((f) => !["sw.js", "offline.json", "index.html"].includes(f.path))
        .sort((a, b) => a.path.localeCompare(b.path));
      const hash = createHash("sha1");
      for (const f of list) {
        f.hash = createHash("sha1").update(readFileSync(join(outDir, f.path))).digest("hex").slice(0, 10);
        hash.update(f.path).update(f.hash);
      }
      hash.update(readFileSync(join(outDir, "index.html")));
      const version = hash.digest("hex").slice(0, 12);
      writeFileSync(join(outDir, "offline.json"), JSON.stringify({ version, files: list }));
    },
  };
}

// Relative base so the build works from any sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: "./",
  plugins: [offlineList()],
});
