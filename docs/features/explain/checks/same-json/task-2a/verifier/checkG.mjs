// Check G + C helper: scan every unit of today's part 4 (as stored in the HEAD blobs) for names of the 24 kinds other than the owning entry's; say which are inside a mark that names the kind.
import { execFileSync } from 'node:child_process';
const git = (...a) => execFileSync('git', ['-C', 'C:/s/sj-text-3a', ...a], { encoding: 'utf8', maxBuffer: 1e8 });
const KINDS = ['flow', 'comparison', 'timeline', 'sequence', 'matrix', 'layers', 'cycle', 'figure', 'tree', 'relationship', 'transformation', 'argument', 'number-line', 'coordinate-plot', 'bar-chart', 't-account', 'waterfall', 'heatmap', 'sample-set', 'histogram', 'box-plot', 'block-stack', 'token-links', 'tensor'];
const DIR = 'packages/control-plane/src/prompts/explanation/explanation-diagram-kinds/';
const names = git('ls-tree', '--name-only', 'HEAD', DIR).split('\n').filter(Boolean).map(p => p.slice(DIR.length));
// word forms to look for: the kind name, its plural/adjective forms
const FORMS = { flow: ['flow', 'flows'], comparison: ['comparison', 'comparisons'], timeline: ['timeline'], sequence: ['sequence'], matrix: ['matrix'], layers: ['layers', 'layer'], cycle: ['cycle', 'cyclic'], figure: ['figure'], tree: ['tree'], relationship: ['relationship'], transformation: ['transformation', 'transformations'], argument: ['argument'], 'number-line': ['number-line', 'number line'], 'coordinate-plot': ['coordinate-plot'], 'bar-chart': ['bar-chart', 'bar chart'], 't-account': ['t-account'], waterfall: ['waterfall'], heatmap: ['heatmap'], 'sample-set': ['sample-set'], histogram: ['histogram'], 'box-plot': ['box-plot'], 'block-stack': ['block-stack'], 'token-links': ['token-links'], tensor: ['tensor'] };
const rows = [];
for (const n of names) {
  const text = git('show', `HEAD:${DIR}${n}`); const owner = n === 'explanation-kinds-shared.md' ? 'SHARED' : n.replace('explanation-kind-', '').replace('.md', '');
  for (const m of text.matchAll(/\{% block ([a-z0-9-]+) %\}\n([\s\S]*?)\n\{% endblock %\}/g)) {
    const block = m[1], body = m[2];
    // mark spans in this block
    const spans = []; for (const w of body.matchAll(/\{% when ([a-z0-9 -]+) %\}([\s\S]*?)\{% endwhen %\}/g)) spans.push({ kinds: w[1].split(' '), start: w.index + w[0].indexOf('%}') + 2, end: w.index + w[0].length - '{% endwhen %}'.length });
    const plain = body.replace(/\{% when [a-z0-9 -]+ %\}/g, m0 => '\u0001'.repeat(m0.length)).replace(/\{% endwhen %\}/g, m0 => '\u0001'.repeat(m0.length)); // keep offsets
    for (const kind of KINDS) for (const form of FORMS[kind]) {
      const re = new RegExp(`(?<![A-Za-z0-9-])${form.replace('-', '\\-')}(?![A-Za-z0-9-])`, 'gi');
      for (const hit of plain.matchAll(re)) {
        if (kind === owner) continue;
        const at = hit.index, span = spans.find(s => at >= s.start && at < s.end);
        const marked = span ? span.kinds.includes(kind) : false;
        rows.push({ owner, block, kind, form, marked: span ? `marked ${span.kinds.join('+')}` : 'unmarked', ok: marked, ctx: plain.slice(Math.max(0, at - 50), at + form.length + 40).replace(/\u0001+/g, '') });
      }
    }
  }
}
const unmarked = rows.filter(r => !r.ok), marked = rows.filter(r => r.ok);
console.log('hits of another kind name:', rows.length, '| inside a mark that names it:', marked.length, '| unmarked:', unmarked.length);
console.log('--- marked'); for (const r of marked) console.log(`[${r.owner}/${r.block}] ${r.kind} (${r.marked}) :: ${JSON.stringify(r.ctx)}`);
console.log('--- unmarked'); for (const r of unmarked) console.log(`[${r.owner}/${r.block}] ${r.kind} (${r.form}) :: ${JSON.stringify(r.ctx)}`);
