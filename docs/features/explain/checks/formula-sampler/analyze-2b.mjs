// Stage 2b analysis (no network): results.jsonl of run-2b.mjs (arm before = sampler off, arm after = sampler on; main f9d50be5e).
// - delivered, valid first time, ms, settled cost per arm;
// - series written as a formula: coordinate-plot series carrying a `formula` string in the author's raw answers (rawGoogle), first answer and any answer;
// - series the sampler refused: every formula series of an "on" answer re-run through the repository's own sampleFormula with fillFormulaSeries's arguments
//   (explanation-formula-series.js); the thrown message verbatim;
// - plotted points against the stated formula, for delivered cards: the formula is the series' `formula` in the delivered (last) raw answer when there is one,
//   else a "y = ..." / "f(x) = ..." written in that series' label or the card's prose; a series counts as differing when any plotted point's y differs from the
//   formula at its x by more than 1% of the y range (or 0.01 absolute).
import fs from 'node:fs';
const { sampleFormula } = await import('file:///C:/s/same-json-run/fs/trees/before/packages/web/src/tutor-diagrams/formula-sampler.js');
const rows = fs.readFileSync('C:/s/same-json-run/fs/results.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const NAME = { before: 'OFF', after: 'ON' };
const pct = (xs, p) => { if (!xs.length) return '-'; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const parse = t => { try { return JSON.parse(t); } catch { return null; } };
const plots = ans => (ans?.visuals ?? []).filter(v => v?.k === 'diagram' && v.spec?.diagram?.kind === 'coordinate-plot').map(v => v.spec.diagram);
const answers = r => (r.rawGoogle ?? []).filter(x => !String(x).startsWith('{"error"')).map(parse).filter(Boolean);
const at = (formula, x, d) => { const p = sampleFormula({ formula, xMin: x, xMax: x + 1e-9, samples: 2 }, { yMin: d.y?.min, yMax: d.y?.max }); return p[0].y; };
const FORMULA_TEXT = /(?:\by\s*=|f\s*\(\s*x\s*\)\s*=)\s*([0-9x.+\-*/^() a-z]{2,80})/i;
const out = [], P = (...s) => out.push(...s), refusals = [];
P('| arm | asks | delivered | valid first time | median ms | p90 ms | settled cost | first answers with a formula series | formula series in first answers | in any answer | refused by the sampler (any answer) | delivered cards with a coordinate-plot | of them: series checked against a stated formula | series whose points differ |');
P('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
const detail = {};
for (const arm of ['before', 'after']) {
  const rs = rows.filter(r => r.arm === arm);
  let firstWith = 0, firstSeries = 0, anySeries = 0, refused = 0, cardsPlot = 0, checked = 0, differ = 0;
  for (const r of rs) {
    const ans = answers(r);
    const fs0 = plots(ans[0]).flatMap(d => (d.series ?? []).filter(s => typeof s?.formula === 'string'));
    if (fs0.length) firstWith++;
    firstSeries += fs0.length;
    for (const a of ans) for (const d of plots(a)) for (const s of (d.series ?? []).filter(s => typeof s?.formula === 'string')) {
      anySeries++;
      if (arm === 'after') { try { sampleFormula({ formula: s.formula, xMin: s.xMin ?? d.x?.min, xMax: s.xMax ?? d.x?.max, samples: s.samples ?? 9 }, { yMin: d.y?.min, yMax: d.y?.max }); } catch (e) { refused++; refusals.push(`${NAME[arm]} ask ${r.idx} (${r.prompt}): formula ${JSON.stringify(s.formula)} x ${s.xMin ?? d.x?.min}..${s.xMax ?? d.x?.max}: ${e.message}`); } }
    }
    if (!r.delivered) continue;
    const delivered = (r.diagrams ?? []).filter(d => d?.kind === 'coordinate-plot');
    if (!delivered.length) continue;
    cardsPlot++;
    const last = ans.at(-1), stated = new Map(plots(last).flatMap(d => (d.series ?? []).filter(s => typeof s?.formula === 'string').map(s => [s.label, s.formula])));
    for (const d of delivered) for (const s of d.series ?? []) {
      if (!Array.isArray(s.points) || s.points.length < 2) continue;
      let formula = stated.get(s.label) ?? null;
      if (!formula) { const m = String(s.label ?? '').match(FORMULA_TEXT) ?? (stated.size === 0 && (d.series ?? []).length === 1 ? String(r.body ?? '').match(FORMULA_TEXT) : null); formula = m ? m[1].trim().replace(/[.,;]$/, '') : null; }
      if (!formula) continue;
      const ys = s.points.map(p => p.y), range = Math.max(...ys) - Math.min(...ys), tol = Math.max(0.01, 0.01 * range);
      let bad = null;
      try { for (const p of s.points) { const y = at(formula, p.x, d); if (Math.abs(y - p.y) > tol) { bad = `x ${p.x}: plotted ${p.y}, formula ${Number(y.toFixed(4))}`; break; } } } catch { continue; }
      checked++;
      if (bad) { differ++; (detail[arm] ??= []).push(`${NAME[arm]} ask ${r.idx} (${r.prompt}), series "${s.label}", formula ${JSON.stringify(formula)}${stated.has(s.label) ? ' (written as a formula series)' : ' (read from the text)'}: ${bad}`); }
    }
  }
  const ms = rs.map(r => r.ms).filter(Number.isFinite), cost = rs.reduce((s, r) => s + (r.costMicros || 0) + 200, 0) / 1e6;
  P(`| ${NAME[arm]} | ${rs.length} | ${rs.filter(r => r.delivered).length} | ${rs.filter(r => r.firstAttemptValid).length} | ${pct(ms, 0.5)} | ${pct(ms, 0.9)} | US$${cost.toFixed(3)} | ${firstWith} | ${firstSeries} | ${anySeries} | ${refused} | ${cardsPlot} | ${checked} | ${differ} |`);
}
P('', 'Per set (delivered / valid first time, OFF then ON):', '');
P('| set | asks | OFF delivered | ON delivered | OFF valid first | ON valid first |', '|---|---|---|---|---|---|');
for (const set of [...new Set(rows.map(r => r.set))]) { const g = arm => rows.filter(r => r.set === set && r.arm === arm); P(`| ${set} | ${g('before').length} | ${g('before').filter(r => r.delivered).length} | ${g('after').filter(r => r.delivered).length} | ${g('before').filter(r => r.firstAttemptValid).length} | ${g('after').filter(r => r.firstAttemptValid).length} |`); }
P('', '### Series the sampler refused, verbatim', '', '```', ...(refusals.length ? refusals : ['none']), '```', '');
P('### Delivered series whose points differ from the stated formula', '', '```', ...(Object.values(detail).flat().length ? Object.values(detail).flat() : ['none']), '```', '');
P('### Every lost ask, verbatim (error code, failure message, refusal events)', '', '```');
for (const r of rows.filter(r => !r.delivered)) { P(`${NAME[r.arm]} ask ${r.idx} (${r.set}; ${r.prompt}; ${r.depth}): ${r.errorCode}: ${r.failureMessage}`); for (const e of (r.events ?? []).filter(e => e.event === 'learn_artifact_invalid')) P(`  attempt ${e.attempt}: ${e.error}`); }
P('```');
fs.writeFileSync('C:/s/same-json-run/fs/analysis.md', out.join('\n') + '\n');
console.log(out.slice(0, 4).join('\n'));
