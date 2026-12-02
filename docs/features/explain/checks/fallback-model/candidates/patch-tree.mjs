// Task B: patch the harness COPY of main 95e62082a (C:/s/same-json-run/fb/tree, never committed anywhere) so a candidate can run as the second step of google-low.
// 1. explanation-models.js: profiles fb-<name> = google-low's author role with its one fallback step replaced by the candidate (globalThis.__FB_STEPS, set before import).
// 2. pricing-registry.js: price rows for the Fireworks candidates (page prices read 2026-12-02), so the spend transport admits and settles them as it does gpt-oss-120b.
import fs from 'node:fs';
const S = 'C:/s/same-json-run/fb/tree/packages/control-plane/src/';
const edit = (file, anchor, add) => {
  const t = fs.readFileSync(S + file, 'utf8');
  if (t.includes('BENCH HARNESS COPY ONLY')) { console.log(file, 'already patched'); return; }
  if (t.split(anchor).length !== 2) throw new Error(file + ': anchor count ' + (t.split(anchor).length - 1));
  const at = t.indexOf(anchor) + anchor.length, eol = t.indexOf('\n', at);
  fs.writeFileSync(S + file, t.slice(0, eol + 1) + add + '\n' + t.slice(eol + 1));
  console.log(file, 'patched');
};
edit('explanation-models.js', "...Object.fromEntries(['fireworks', 'cerebras', 'google'].flatMap(",
  "    ...Object.fromEntries((globalThis.__FB_STEPS ?? []).map(([name, step]) => [`fb-${name}`, { version: 1, roles: { author: { ...chainRole('google', 'low'), fallbacks: [{ ...step }] } } }])), // BENCH HARNESS COPY ONLY (Task B)");
const PRICES = { 'deepseek-v4p1-flash': [0.3, 1.2], 'deepseek-v4p1-flash-1017': [0.3, 1.2], 'glm-5p3-flash': [0.15, 0.5], 'hy4-flash': [0.07, 0.281], 'inkling-2-mini': [0.15, 0.5], 'inkling-2-small': [0.3, 1],
  'minimax-m3': [0.3, 1.2], 'minimax-m3p1-flash': [0.15, 0.6], 'nemotron-lightning-3p5-30b-a3b': [0.05, 0.2] };
edit('pricing-registry.js', "row('fireworks', 'accounts/fireworks/models/gpt-oss-120b', 'standard', 'output'",
  '// BENCH HARNESS COPY ONLY (Task B): Fireworks serverless prices from each model page on fireworks.ai/models, read 2026-12-02\n' +
  Object.entries(PRICES).map(([id, [i, o]]) => `row('fireworks', 'accounts/fireworks/models/${id}', 'standard', 'input', ${i}, PER.mtok, VERIFIED, 'bench copy', 'https://fireworks.ai/models/fireworks/${id}', '2026-12-02');\nrow('fireworks', 'accounts/fireworks/models/${id}', 'standard', 'output', ${o}, PER.mtok, VERIFIED, 'bench copy', 'https://fireworks.ai/models/fireworks/${id}', '2026-12-02');`).join('\n'));
