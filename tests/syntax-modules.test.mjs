import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, copyFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// `node --check file.js` treats a .js file as a classic script and can miss errors that only a module has. These pages are modules, so each one is checked as an .mjs copy.
// (A comment that swallowed the end of a try block once took the whole Crew app down without failing any other test.)
const root = new URL('../', import.meta.url).pathname;
const dirs = ['crm', 'crm/pages', 'admin'];
const dir = mkdtempSync(join(tmpdir(), 'mxp-syntax-'));
for (const d of dirs) {
  for (const f of readdirSync(join(root, d)).filter((x) => x.endsWith('.js'))) {
    test(`${d}/${f} parses as a module`, () => {
      const copy = join(dir, d.replace('/', '_') + '_' + f.replace(/\.js$/, '.mjs'));
      copyFileSync(join(root, d, f), copy);
      try { execFileSync(process.execPath, ['--check', copy], { stdio: 'pipe' }); } catch (e) { assert.fail(`${d}/${f}: ${String(e.stderr || e.message).split('\n').slice(0, 4).join(' | ')}`); }
    });
  }
}
