// The numbers of a delivered card's diagrams (the harness's `diagrams`: the parsed rh-diagram objects of the body), sorted ascending, so the lead can count the distinct number sets per reference.
// A number is what the mask (packages/control-plane/src/explanation-references.js maskNumbers) hides from the author: every numeric field (values, points, labels' numbers, axis limits, indices)
// and every number written inside a text field, except in the fields that name things (NAME_KEYS) and in the `variables` list.
// shortcut: NAME_KEYS is copied from explanation-references.js (not exported there); update both if the mask's list changes.
const NAME_KEYS = new Set(['id', 'from', 'to', 'node', 'parent', 'repeatTo', 'highlightPath', 'kind', 'role', 'stackRole', 'variant', 'layout', 'figure', 'side', 'orientation', 'direction', 'anchor', 'type']);
const NUMBER = /-?\d+(?:\.\d+)?/g; // the card check's number (explanation-calculation.js); "5,376" reads as 5 and 376

export function numbersOf(diagrams) {
  const found = [];
  const walk = (node, key) => {
    if (key === 'variables') return;
    if (typeof node === 'number') found.push(node);
    else if (typeof node === 'string') { if (!NAME_KEYS.has(key)) for (const match of node.matchAll(NUMBER)) found.push(Number(match[0])); }
    else if (Array.isArray(node)) node.forEach(item => walk(item, key));
    else if (node && typeof node === 'object') for (const [name, item] of Object.entries(node)) walk(item, name);
  };
  for (const diagram of diagrams ?? []) walk(diagram, '');
  return found.sort((a, b) => a - b);
}

// Self-test: node numbers-of.mjs
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const assert = (await import('node:assert/strict')).default;
  const heatmap = { kind: 'heatmap', title: 'Actual and predicted classes', columns: ['Negative', 'Positive'], rows: [{ label: 'Negative', cells: [90, 10] }, { label: 'Positive', cells: [20, 80] }],
    range: { min: 0, max: 100 }, highlights: [{ row: 1, column: 0 }], caption: 'The highlighted 20 are actual positives predicted negative.' };
  assert.deepEqual(numbersOf([heatmap]), [0, 0, 1, 10, 20, 20, 80, 90, 100]);
  const plot = { kind: 'coordinate-plot', title: 'Fit 2', x: { label: 'Lag', min: 0, max: 6 }, y: { label: 'r', min: -1, max: 1 }, series: [{ label: 'ACF', points: [{ x: 1, y: 0.7 }, { x: 2, y: -0.25 }] }],
    variables: [{ name: 'a', value: 99 }], blocks: [{ id: 'fit-4', repeatTo: 'b2' }] };
  assert.deepEqual(numbersOf([plot]), [-1, -0.25, 0, 0.7, 1, 1, 2, 2, 6], 'title number counted; variables and name fields skipped');
  assert.deepEqual(numbersOf([heatmap, plot]).length, 18, 'several diagrams pool their numbers');
  assert.deepEqual(numbersOf(null), []);
  console.log('numbers-of self-test ok:', JSON.stringify(numbersOf([heatmap])));
}
