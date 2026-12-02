// usage: node classify-new.mjs <root> <baseRev>: the class (affected.mjs classify) of every file added or modified since baseRev
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [root, base] = process.argv.slice(2);
const { classify } = await import('file:///' + root + '/scripts/ci/affected.mjs');
const map = JSON.parse(readFileSync(`${root}/scripts/ci/check-map.json`, 'utf8'));
const files = execFileSync('git', ['-C', root, 'diff', '--name-only', '--diff-filter=AMR', `${base}..HEAD`], { encoding: 'utf8' }).trim().split('\n');
const counts = {};
for (const f of files) { const c = classify(f, map); counts[c] = (counts[c] ?? 0) + 1; if (c === 'unmapped') console.log('UNMAPPED', f); }
console.log(files.length, 'changed files; classes', JSON.stringify(counts));
