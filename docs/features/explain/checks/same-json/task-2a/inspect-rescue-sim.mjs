// Read-only diagnostic: of the asks that were lost, how many have a first author answer with a visual that M1's rescue rule (rescuedVisualTag of feat/same-json-four 08eab4313) would read as a diagram.
// It applies the rule to the recorded raw answers; it does not re-run any model call and changes no code.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const rows = fs.readFileSync('C:/s/same-json-run/task2a/results.jsonl', 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const m1 = await import(pathToFileURL('C:/s/same-json-run/four-trees/after/packages/control-plane/src/learn-primitives.js').href);
const rescued = m1.rescuedVisualTag;
if (typeof rescued !== 'function') { console.error('rescuedVisualTag not exported'); process.exit(1); }
const NAME = { before: 'BASE', after: 'BRANCH' };
const isNoPlan = r => String(r.set).endsWith('-noplan');
const parse = raw => { try { return JSON.parse(raw); } catch { return null; } };
const out = {};
for (const r of rows) {
  const key = `${NAME[r.arm]}|${isNoPlan(r) ? 'noplan' : 'planned'}`;
  const o = out[key] ??= { asks: 0, lost: 0, lostWithRescuableVisual: 0, deliveredWithRescuableVisual: 0, asksWithRescuableVisualInFirstAnswer: 0 };
  o.asks++;
  const answers = (r.rawGoogle ?? []).filter(x => !String(x).startsWith('{"error"')).map(parse).filter(Boolean);
  const first = answers[0];
  const any = first && Array.isArray(first.visuals) && first.visuals.some(v => rescued(v) !== null);
  if (any) o.asksWithRescuableVisualInFirstAnswer++;
  if (!r.delivered) { o.lost++; if (any) o.lostWithRescuableVisual++; } else if (any) o.deliveredWithRescuableVisual++;
}
for (const [k, v] of Object.entries(out)) console.log(k, JSON.stringify(v));
