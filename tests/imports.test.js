// Every screen that shows translated text must import t() — a missing import
// builds fine but crashes the screen when it opens.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = join(dir, e.name);
  if (e.isDirectory()) return files(p);
  return /\.(jsx?|mjs)$/.test(e.name) ? [p] : [];
});

describe('translations', () => {
  it('every file that calls t(…) imports or defines t', () => {
    // offline.js has its own local t(tagalog, english) picker.
    const missing = files('src').filter((f) => !f.endsWith('offline.js')).filter((f) => {
      const code = readFileSync(f, 'utf8');
      if (!/(^|[^\w.])t\(\s*['"`]/m.test(code)) return false;
      return !/import\s*\{[^}]*\bt\b[^}]*\}\s*from/.test(code) && !/^(export\s+)?(const|function|let)\s+t\b\s*[=(]/m.test(code); // top level only
    });
    expect(missing).toEqual([]);
  });
});
