// M3a measurement plan: one pass of the gate benchmark's ask list (the list behind the 3x gate of stack commit c0e8f365a: scripts/explain-bench/sets of regression, baseline, aiml, sequence,
// content, correct-svg, illustrations), planner on, google-low, BASE = M2's tip (547ac84d8, arm before), BRANCH = M3a's tip (arm after); then the first 60 asks of the same list again with the
// planner OFF (the no-plan text is regrouped, so it is measured too). Asks flagged needsPicture are left out: the in-process harness draws no pictures and the picture-only card is M3b.
// Depth: sets without depths are asked at the default depth (balanced); correct-svg asks at overview, standard and deep (brief, balanced, detailed); illustrations at standard.
import fs from 'node:fs';
const SETS = 'C:/s/sj-text-3a/scripts/explain-bench/sets/';
const ORDER = ['regression', 'baseline', 'aiml', 'sequence', 'content', 'correct-svg', 'illustrations'];
const DEPTH = { overview: 'brief', standard: 'balanced', deep: 'detailed' };
const asks = [];
let skipped = 0, total = 0;
for (const name of ORDER) {
  const j = JSON.parse(fs.readFileSync(`${SETS}${name}.json`, 'utf8'));
  for (const q of j.prompts) {
    const depths = j.defaultDepths ?? [null]; // a prompt's own `depths` object holds its per-depth expectations, not the depths asked
    for (const d of depths) {
      total++;
      if (q.needsPicture) { skipped++; continue; }
      asks.push({ set: name, tag: q.id, prompt: q.prompt, depth: d ? DEPTH[d] : 'balanced', needsPicture: !!q.needsPicture, noPicture: !!q.noPicture });
    }
  }
}
const items = asks.map((a, i) => ({ idx: i + 1, set: a.set, tag: a.tag, refId: null, rep: 1, prompt: a.prompt, depth: a.depth, profile: 'google-low' }));
const planned = items.length;
for (const a of items.slice(0, 60)) items.push({ ...a, idx: items.length + 1, set: a.set + '-noplan', planner: 'off' });
const runs = items.length * 2;
fs.writeFileSync(process.argv[2] ?? 'plan.json', JSON.stringify({ meta: { askListTotal: total, skippedNeedsPicture: skipped, plannedAsks: planned, noPlanAsks: 60, items: items.length, runs, estimateUsd: Math.round(runs * 0.0048 * 100) / 100, stopLineUsd: 5.0 }, items }, null, 1));
console.log(`ask list ${total} (set, id, depth) asks; left out as needsPicture ${skipped}; planned asks ${planned}; no-plan asks 60; items ${items.length}; runs ${runs} (2 arms); estimate US$${(runs * 0.0048).toFixed(2)}`);
const bySet = {}; for (const a of asks) bySet[a.set] = (bySet[a.set] ?? 0) + 1;
console.log(JSON.stringify(bySet), 'first 60 end in', items[59].set);
