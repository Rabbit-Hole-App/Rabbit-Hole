// Step 4d: for every tutor-diagrams reference/data file (*-references.js, *-reference.js, *-data.js) and calculation-undeclared.json, call the fast path's own
// affectedTests (scripts/mvp-fast-path.mjs) with that one file and the tests map the CLI builds (every tracked *.test.mjs / *.test.js with its text), and say
// whether calculation-declarations.test.mjs is in the run: named, or inside a whole-suite run of packages/web. usage: node fast-path-select.mjs <treeRoot>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const root = process.argv[2];
const { affectedTests } = await import('file:///' + root + '/scripts/mvp-fast-path.mjs');
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
const tests = new Map(git('ls-files', '--', '*.test.mjs', '*.test.js').split('\n').filter(Boolean).map(p => [p, readFileSync(`${root}/${p}`, 'utf8')]));
const DECL = 'packages/web/src/tutor-diagrams/calculation-declarations.test.mjs';
if (!tests.has(DECL)) throw new Error('no declarations test in ' + root);
const files = git('ls-files', '--', 'packages/web/src/tutor-diagrams/').split('\n')
  .filter(p => /^packages\/web\/src\/tutor-diagrams\/[^/]+-(references?|data)\.js$/.test(p) || p === 'packages/web/src/tutor-diagrams/calculation-undeclared.json');
let named = 0, whole = 0; const missed = [];
for (const f of files) {
  const web = affectedTests([f], tests).find(e => e.cwd === 'packages/web');
  if (web?.ran.includes(DECL)) named++; else if (web?.ran.includes('all packages/web')) whole++; else missed.push(f);
}
console.log(`${root}: ${files.length} files (${files.filter(f => f.endsWith('-references.js')).length} *-references.js, ${files.filter(f => f.endsWith('-reference.js')).length} *-reference.js, ${files.filter(f => f.endsWith('-data.js')).length} *-data.js, 1 json)`);
console.log(`declarations test selected for ${named + whole} of ${files.length}: named ${named}, inside a whole packages/web run ${whole}; not selected ${missed.length}`);
for (const f of missed) console.log('  not selected: ' + f);
