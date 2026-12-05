import { test } from "node:test";
import assert from "node:assert/strict";
import { EN } from "../src/lib/i18n/en";
import fs from "fs";
import path from "path";

const GEO = /[Ⴀ-ჿᲐ-Ჿⴀ-⴯]/;
function walk(d: string, out: string[] = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(f.name)) out.push(p);
  }
  return out;
}

test("every t(\"…Georgian…\") literal has an English entry", () => {
  const re = /\bt\(\s*(["`])((?:\\.|(?!\1)[^\\])*)\1\s*\)/g;
    const missing: string[] = [];
    for (const f of walk(path.join(import.meta.dirname, "../src"))) {
      if (f.includes(`${path.sep}i18n${path.sep}`)) continue;
      const src = fs.readFileSync(f, "utf8");
      for (const m of src.matchAll(re)) {
        const key = m[2];
        if (GEO.test(key) && !(key in EN)) missing.push(`${path.relative(process.cwd(), f)}: ${key}`);
      }
    }
  assert.deepEqual(missing, []);
});
test("English values contain no Georgian letters", () => {
  assert.deepEqual(Object.entries(EN).filter(([, v]) => GEO.test(v)).map(([k]) => k), []);
});
