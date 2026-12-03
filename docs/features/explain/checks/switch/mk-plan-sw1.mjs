// Switch stage 1 measurement plan, built like C:/s/same-json-run/four/mk-plan-four.mjs: each of the 31 references the switch declares, asked by its own first prompt (as mk-plan-four does) at
// Balanced, three asks each; every fourth of them (the 4th, 8th, ... in the list order below) also at Brief and Detailed, two asks each. Profile google-low; both arms (no `arms` field), so
// run-four.mjs runs each item on "before" (main f9d50be5e) and "after" (feat/explain-switch-1). Seeds as the harness makes them (bench-<idx>-<rep>).
// usage: node mk-plan-sw1.mjs [plan.json] [tree root that holds the branch, default C:/s/sw1-int]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const [out = 'plan.json', root = 'C:/s/sw1-int'] = process.argv.slice(2);
const DECLARED = ['aligned-distribution-drift', 'bayes-additive-log-scores', 'bayesian-search-surrogate', 'class-conditional-densities', 'classification-cost-matrix', 'clustering-inertia-elbow',
  'contextual-time-anomaly', 'd2l-schedule-heldout-training-outcome', 'double-descent-curve', 'event-created-label-time', 'figure-gallery-depth-attention', 'figure-retro-chunk-attention',
  'forecast-horizon-uncertainty', 'general-t-account-9', 'general-waterfall-10', 'gmm-elliptical-components', 'label-delay-monitoring', 'ml-clustering-comparison', 'ml-ranked-anomaly-scores',
  'ml-transformer-attention-across-distance', 'ml-transformer-attention-softmax', 'ml-transformer-cross-attention', 'ml-word2vec-centre-and-context-tables', 'ml-word2vec-signed-embedding-heatmap',
  'nested-cross-validation-folds', 'point-in-time-created-time', 'pool-fired-tile-widths', 'pool-sunflower-tray-heights', 'precision-recall-thresholds', 'repeated-fit-uncertainty', 'weighted-training-examples'];
const { diagramReferences } = await import(pathToFileURL(`${root}/packages/web/src/tutor-diagrams/reference-library.js`).href);
const byId = new Map(diagramReferences.map(ref => [ref.id, ref]));
for (const id of DECLARED) if (!byId.get(id)?.calculation) throw new Error(`${id} is not a declared reference in ${root}`); // the plan must match the tree it measures
const items = [];
const add = (id, depth, reps) => { for (let rep = 1; rep <= reps; rep++) items.push({ idx: items.length + 1, set: 'sw1', tag: id, refId: id, rep, prompt: byId.get(id).prompts[0], depth, profile: 'google-low' }); };
for (const id of DECLARED) add(id, 'balanced', 3);
const extra = DECLARED.filter((_, i) => i % 4 === 3);
for (const id of extra) for (const depth of ['brief', 'detailed']) add(id, depth, 2);
const runs = items.length * 2;
const perRun = 0.4586 / 158; // measured: the M1 run settled US$0.4586 over 158 runs (C:/s/same-json-run/four/cost.txt)
fs.writeFileSync(out, JSON.stringify({ meta: { items: items.length, runs, estimateUsd: Math.round(runs * perRun * 100) / 100, estimateBasis: 'M1 run: US$0.4586 settled over 158 runs', extraDepths: extra }, items }, null, 1));
console.log('plan', items.length, 'items,', runs, 'runs; Brief and Detailed also for', extra.join(', '));
