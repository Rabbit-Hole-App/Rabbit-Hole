// Read-only diagnostic: the visual tags ("k") Gemini wrote in the raw author answers, by arm and form; which refusal events followed. Counts only.
import fs from 'node:fs';
const rows = fs.readFileSync('C:/s/same-json-run/task2a/results.jsonl', 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const NAME = { before: 'BASE', after: 'BRANCH' };
const OK = new Set(['diagram', 'spec', 'picture']);
const isNoPlan = r => String(r.set).endsWith('-noplan');
const tagsOf = raw => [...String(raw).matchAll(/"k"\s*:\s*"([^"]*)"/g)].map(m => m[1]);
const tally = {};
const lostDetail = [];
for (const r of rows) {
  const form = isNoPlan(r) ? 'noplan' : 'planned';
  const key = `${NAME[r.arm]}|${form}`;
  const t = tally[key] ??= { asks: 0, askWithBadTagFirstAnswer: 0, askWithBadTagAnyAnswer: 0, lost: 0, lostWithBadTag: 0, lostMissingVisual: 0, badTags: {} };
  t.asks++;
  const answers = (r.rawGoogle ?? []).filter(x => !String(x).startsWith('{"error"'));
  const first = answers[0] ? tagsOf(answers[0]) : [];
  const anyBad = answers.some(a => tagsOf(a).some(x => !OK.has(x)));
  const firstBad = first.some(x => !OK.has(x));
  if (firstBad) t.askWithBadTagFirstAnswer++;
  if (anyBad) t.askWithBadTagAnyAnswer++;
  for (const a of answers.slice(0, 1)) for (const x of tagsOf(a)) if (!OK.has(x)) t.badTags[x] = (t.badTags[x] ?? 0) + 1;
  if (!r.delivered) {
    t.lost++;
    const errs = (r.events ?? []).filter(e => e.event === 'learn_artifact_invalid').map(e => String(e.error).split(':')[0]);
    const mv = errs.includes('explanation_missing_visual');
    if (mv) t.lostMissingVisual++;
    if (anyBad) t.lostWithBadTag++;
    lostDetail.push({ idx: r.idx, arm: NAME[r.arm], form, ask: String(r.prompt).slice(0, 40), depth: r.depth, errs: [...new Set(errs)].join('+'), tagsPerAnswer: answers.map(a => tagsOf(a).join('/')).join(' ; ') });
  }
}
for (const [k, v] of Object.entries(tally)) console.log(k, JSON.stringify(v));
console.log('--- lost asks');
for (const d of lostDetail.sort((a, b) => a.idx - b.idx)) console.log(JSON.stringify(d));
