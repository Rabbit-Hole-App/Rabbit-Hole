// For every file in the part 4 folder, explanation-kinds.js and the generated module: call the fast path's own affectedTests (scripts/mvp-fast-path.mjs)
// with that one file and the tests map the CLI builds (every tracked *.test.mjs / *.test.js with its text); print what it runs and whether explanation-kinds.test.js is in it
// (named, or inside a whole-suite run of packages/control-plane). Also the whole branch diff against a base. usage: node fast-path-kinds.mjs <treeRoot> <baseRev>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [root, base] = process.argv.slice(2);
const { affectedTests } = await import('file:///' + root + '/scripts/mvp-fast-path.mjs');
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
const tests = new Map(git('ls-files', '--', '*.test.mjs', '*.test.js').split('\n').filter(Boolean).map(p => [p, readFileSync(`${root}/${p}`, 'utf8')]));
const KINDS = 'packages/control-plane/test/explanation-kinds.test.js';
const has = plan => { const cp = plan.find(e => e.cwd === 'packages/control-plane'); return cp?.ran.includes(KINDS) ? 'named' : cp?.ran.includes('all packages/control-plane') ? 'whole cp suite' : 'NOT selected'; };
const show = plan => plan.map(e => `${e.cwd}: ${e.ran.join(', ')}${e.uncovered.length ? ` (uncovered: ${e.uncovered.join(', ')})` : ''}`).join(' | ') || '(nothing)';
const folder = git('ls-files', '--', 'packages/control-plane/src/prompts/explanation/').split('\n').filter(Boolean);
const tally = {};
for (const f of [...folder, 'packages/control-plane/src/explanation-kinds.js', 'packages/control-plane/src/explanation-prompts.generated.js']) {
  const plan = affectedTests([f], tests), h = has(plan); tally[h] = (tally[h] ?? 0) + 1;
  console.log(`${f}\n  -> ${h}; runs ${show(plan)}`);
}
console.log('tally', JSON.stringify(tally));
const changed = git('diff', '--name-only', '--diff-filter=ACMR', base, 'HEAD').split('\n').filter(Boolean);
const plan = affectedTests(changed, tests);
console.log(`whole diff ${base}..HEAD (${changed.length} files) -> ${has(plan)}; runs ${show(plan)}`);
