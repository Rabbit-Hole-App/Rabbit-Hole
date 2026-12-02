// Same-JSON task 2 (M3a): part 4 of the explanation author's system text, "# Diagram kinds and their fields", is one shared file and one entry per diagram kind
// (src/prompts/explanation/explanation-diagram-kinds/). A planned card is sent the shared lines and the entries of the kinds its answer schema allows; a card with no plan is sent
// src/prompts/explanation/explanation-diagram-kinds.md unchanged (owner 2026-12-02: M3a is released for planned cards only). Every sentence of that live file is stored once, verbatim, in the
// folder, so the two cannot drift apart. No model call: requests are built and read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { diagramReferences } from '../../web/src/tutor-diagrams/reference-library.js';
import { EXPLANATION_PROMPT_FILES } from '../src/explanation-prompts.generated.js';
import { hasPromptBlock, keepWhen, markedKinds, parsePromptText, promptBlock } from '../src/explanation-prompt.js';
import { KIND_ORDER, LIST_ONE, LIST_TWO, SCHEMA_KINDS, SHARED_FILE, entryFile, explanationKindsText, narrowKindsText } from '../src/explanation-kinds.js';
import { allowedKinds } from '../src/explanation-references.js';
import { planWithReferenceKind, prepareArtifactAuthorRequest } from '../src/learn-artifact.js';
import { assembledSystem, stepRequest } from '../src/explanation-fast-chain.js';
import { planFromAnswers } from '../src/explanation-planner.js';

// Part 4 as a card with no plan is sent it, read off the live file: its kinds block, one space, its closing block (learn-artifact.js explanationTail).
const LIVE = parsePromptText('explanation-diagram-kinds.md', readFileSync(new URL('../src/prompts/explanation/explanation-diagram-kinds.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')).blocks;
const TODAY = `${LIVE.kinds} ${LIVE.closing}`;
const HEAD = '# Diagram kinds and their fields';

// THE SPLITTER. A text is cut into units, and only these: the heading line; a lead ("Kinds:" or "Additional teaching layouts:"); a clause of a list; a sentence.
// A sentence ends at ". " (a period, one space, a capital letter) or at the end of the text. A list sentence is a lead, one space, its clauses and a closing period; the clauses of the
// Kinds list are separated by ", " and those of the Additional teaching layouts list by "; ", and a clause starts with "<kind> for ". A separator ("\n" after the heading, " " between
// sentences, " " after a lead, ", " or "; " between clauses, "." after the last clause) belongs to no unit: it is a joining character, which stays in code (explanation-kinds.js).
const LEADS = { 'Kinds:': ', ', 'Additional teaching layouts:': '; ' };
function splitUnits(text) {
  const [heading, ...rest] = text.split('\n');
  assert.equal(rest.length, 1, 'a heading line, then one paragraph');
  const units = [{ role: 'heading', text: heading }];
  for (const sentence of rest[0].split(/(?<=\.) (?=[A-Z])/)) {
    const lead = Object.keys(LEADS).find(candidate => sentence.startsWith(`${candidate} `));
    if (!lead) { units.push({ role: 'sentence', text: sentence }); continue; }
    assert.ok(sentence.endsWith('.'), `a list sentence ends with a period: ${sentence.slice(0, 40)}`);
    units.push({ role: 'lead', text: lead });
    for (const clause of sentence.slice(lead.length + 1, -1).split(new RegExp(`${LEADS[lead]}(?=(?:${SCHEMA_KINDS.join('|')}) for )`))) units.push({ role: lead === 'Kinds:' ? 'clause-one' : 'clause-two', text: clause });
  }
  return units;
}
// The units put back together with the joining characters above.
function serialize(units) {
  const [heading, ...rest] = units, out = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].role !== 'lead') { out.push(rest[i].text); continue; }
    const clauses = [];
    while (rest[i + 1]?.role.startsWith('clause')) clauses.push(rest[++i].text);
    out.push(`${rest[i - clauses.length].text} ${clauses.join(LEADS[rest[i - clauses.length].text])}.`);
  }
  return `${heading.text}\n${out.join(' ')}`;
}
const key = unit => `${unit.role} ${unit.text}`;
const sortedKeys = units => units.map(key).sort();

// Every piece the files store, with its owner ('*' = the shared file) and its raw text (marks in).
function storedPieces() {
  const pieces = [], add = (role, text, owner) => pieces.push({ role, text, owner });
  for (const [block, role] of [['heading', 'heading'], ['spec', 'sentence'], ['kinds-lead', 'lead'], ['ids', 'sentence'], ['labels', 'sentence'], ['more-lead', 'lead'], ['schema', 'sentence']]) add(role, promptBlock(SHARED_FILE, block), '*');
  for (const line of promptBlock(SHARED_FILE, 'several').split('\n')) add('sentence', line, '*');
  for (const kind of SCHEMA_KINDS) {
    const file = entryFile(kind);
    if (!Object.hasOwn(EXPLANATION_PROMPT_FILES, file)) continue;
    if (hasPromptBlock(file, 'clause')) add(LIST_ONE.includes(kind) ? 'clause-one' : 'clause-two', promptBlock(file, 'clause'), kind);
    if (hasPromptBlock(file, 'sentences')) for (const line of promptBlock(file, 'sentences').split('\n')) add('sentence', line, kind);
  }
  return pieces;
}
// What a card that allows `allowed` must be sent, read off the stored pieces and not off the joiner: the shared pieces, the pieces of the allowed kinds, each with its marks resolved.
function expectedUnits(allowed) {
  const kept = storedPieces().filter(piece => piece.owner === '*' || allowed.has(piece.owner)).map(piece => ({ role: piece.role, text: keepWhen(piece.text, allowed) })).filter(piece => piece.text);
  const has = role => kept.some(piece => piece.role === role);
  return kept.filter(piece => piece.role !== 'lead' || has(piece.text === 'Kinds:' ? 'clause-one' : 'clause-two'));
}
const part4 = description => description.slice(description.indexOf(HEAD), description.indexOf('\n\nBased on the rules above, this card:'));

test('the splitter is lossless: today\'s text, cut into units and put back with the joining characters, is today\'s text', () => {
  const units = splitUnits(TODAY);
  assert.equal(serialize(units), TODAY);
  assert.deepEqual(['heading', 'lead', 'clause-one', 'sentence', 'clause-two'].map(role => units.filter(unit => unit.role === role).length), [1, 2, 17, 17, 4]);
  assert.ok(!TODAY.includes('{%') && !TODAY.includes('%}'), 'the mark syntax occurs in none of today\'s text');
});

test('every sentence of today\'s text is stored once, verbatim: the pieces of the files are the units of today\'s text, as a multiset, and put back in today\'s order they are today\'s text byte for byte', () => {
  const today = splitUnits(TODAY), pieces = storedPieces().map(piece => ({ role: piece.role, text: keepWhen(piece.text) }));
  assert.deepEqual(sortedKeys(pieces), sortedKeys(today), 'the shared file and the entries hold exactly today\'s units, none twice, none new');
  const back = today.map(unit => { const hits = pieces.filter(piece => key(piece) === key(unit)); assert.equal(hits.length, 1, `stored once: ${unit.text.slice(0, 50)}`); return hits[0]; });
  assert.equal(serialize(back), TODAY);
});

// Every entry joined is the order each planned card's text follows; no request is sent it (a card with no plan gets TODAY: owner 2026-12-02, the no-plan regrouping is parked).
test('every entry joined: today\'s units as a multiset, in the documented order, and as long as today\'s text', () => {
  const text = explanationKindsText(), units = splitUnits(text);
  assert.equal(serialize(units), text, 'the text follows the joiners the splitter documents');
  assert.deepEqual(sortedKeys(units), sortedKeys(splitUnits(TODAY)));
  assert.equal(text.length, TODAY.length, 'only the order of the sentences changed');
  assert.equal(explanationKindsText(new Set(SCHEMA_KINDS)), text, 'a set of every kind reads as every entry');
  // The documented order: the heading, the spec sentence, the Kinds list in today\'s list order, the id and label sentences, the Additional teaching layouts list, the sentences of each kind in KIND_ORDER, the
  // sentences about several kinds, the closing schema sentence.
  const starts = units.map(unit => unit.text.slice(0, 26));
  assert.deepEqual(starts.slice(0, 3), [HEAD.slice(0, 26), 'The spec of a diagram is o', 'Kinds:']);
  assert.deepEqual(units.filter(unit => unit.role === 'clause-one').map(unit => unit.text.split(' for ')[0]), [...LIST_ONE]);
  assert.deepEqual(units.filter(unit => unit.role === 'clause-two').map(unit => unit.text.split(' for ')[0]), [...LIST_TWO]);
  const sentences = units.filter(unit => unit.role === 'sentence').map(unit => unit.text);
  const order = ['The spec of a diagram', 'IDs start with a letter.', 'Labels are short', 'Concurrent preprocessing', 'Start action labels in a flow', 'For a binary tree use kind', 'Tree hierarchy, binary and dendrogram', 'An operation on a binary tree',
    'Connected feedback and lineage', 'Use coordinate-plot for regression', 'Use grouped or stacked bar-chart', 'Name block-stack components', 'For token-links, show', 'Use a scaled-lanes timeline', 'Use comparison visual panels', 'These compositions contain', 'Follow the tool schema'];
  assert.equal(sentences.length, order.length);
  order.forEach((start, i) => assert.ok(sentences[i].startsWith(start), `sentence ${i} starts with ${start}`));
  assert.deepEqual(KIND_ORDER.slice(-2), ['block-stack', 'token-links']);
});

test('a planned card is sent the shared lines and the entries of the kinds allowed, nothing else: every kind alone, and pairs', () => {
  const sets = [...SCHEMA_KINDS.map(kind => [kind]), ['flow', 'cycle'], ['flow', 'relationship'], ['cycle', 'tree'], ['tree', 'flow'], ['bar-chart', 'coordinate-plot'], ['timeline', 'matrix'], ['comparison', 'transformation'], ['heatmap', 'box-plot'], ['token-links', 'block-stack'], ['tensor', 'tree']];
  for (const kinds of sets) {
    const allowed = new Set(kinds), text = explanationKindsText(allowed);
    assert.equal(serialize(splitUnits(text)), text, kinds.join('+'));
    assert.deepEqual(sortedKeys(splitUnits(text)), sortedKeys(expectedUnits(allowed)), kinds.join('+'));
    assert.ok(text.startsWith(`${HEAD}\nThe spec of a diagram is one TutorDiagram object`) && text.endsWith('no invented kind, SVG, CSS, colour or position fields.'), 'the shared lines are always there');
    for (const kind of SCHEMA_KINDS) {
      if (!Object.hasOwn(EXPLANATION_PROMPT_FILES, entryFile(kind))) continue;
      const own = [hasPromptBlock(entryFile(kind), 'clause') && promptBlock(entryFile(kind), 'clause'), hasPromptBlock(entryFile(kind), 'sentences') && promptBlock(entryFile(kind), 'sentences').split('\n')[0]].filter(Boolean)[0];
      const probe = keepWhen(own, new Set(SCHEMA_KINDS)).slice(0, 48);
      assert.equal(text.includes(probe), allowed.has(kind), `${kind} in ${kinds.join('+')}`);
    }
  }
  assert.ok(explanationKindsText(new Set(['bar-chart'])).length < 900, 'the top-k card: about nine hundred characters or fewer, not seven thousand');
});

test('tensor has no entry: a card that allows only it is sent the shared lines', () => {
  assert.deepEqual(SCHEMA_KINDS.filter(kind => !Object.hasOwn(EXPLANATION_PROMPT_FILES, entryFile(kind))), ['tensor']);
  const text = explanationKindsText(new Set(['tensor']));
  assert.deepEqual(splitUnits(text).map(unit => unit.role), ['heading', 'sentence', 'sentence', 'sentence', 'sentence']);
  assert.ok(!text.includes('Kinds:') && !text.includes('Additional teaching layouts:'), 'a list with no clause left is left out');
});

// RULE 5. Every mark, with the kinds it names. A sentence that points at a kind goes when that kind is not allowed; a sentence about several kinds goes when none of them is.
const MARKS = [
  ['explanation-kind-coordinate-plot.md', 'bar-chart', 'if the x values are categories or indices (folds, classes, models, runs), use a bar-chart (grouped when comparing series), not a line; '],
  ['explanation-kind-flow.md', 'cycle relationship', 'use cycle or relationship for a loop; '],
  ['explanation-kind-tree.md', 'flow', '; an optional flow can explain additional steps but cannot replace it'],
  ['explanation-kinds-shared.md', 'flow', ', flow node label 60 and edge label 30'],
  ['explanation-kinds-shared.md', 'timeline matrix', 'Use a scaled-lanes timeline for numeric time windows, cutoffs, availability and TTL, and a teaching matrix for highlighted data cells.'],
  ['explanation-kinds-shared.md', 'comparison transformation', 'Use comparison visual panels for actual diagrams on coordinated axes, and transformation visual states when showing how the same records or points change.'],
  ['explanation-kinds-shared.md', 'comparison transformation', 'These compositions contain only bounded leaf diagrams; never nest comparisons or transformations.'],
];
test('the marks are these seven, each names real diagram kinds, and what a mark holds is cut whole: no word of the sentence around it changes', () => {
  const found = Object.entries(EXPLANATION_PROMPT_FILES).flatMap(([name, { text }]) => [...text.matchAll(/\{% when ([a-z0-9 -]+) %\}([\s\S]*?)\{% endwhen %\}/g)].map(match => [name.split('/').pop(), match[1], match[2]]));
  assert.deepEqual(found, MARKS);
  for (const [, kinds] of found) for (const kind of kinds.split(' ')) assert.ok(SCHEMA_KINDS.includes(kind), kind);
  const text = (...kinds) => explanationKindsText(new Set(kinds));
  // a sentence pointing at another kind: kept when that kind is allowed, cut (with its own separator) when it is not
  assert.ok(!text('flow').includes('use cycle or relationship for a loop') && text('flow', 'cycle').includes('use cycle or relationship for a loop') && text('flow', 'relationship').includes('use cycle or relationship for a loop'));
  assert.ok(text('flow').includes('an outcome has none; a fork starts parallel paths and a merge joins them)') && text('flow', 'cycle').includes('an outcome has none; use cycle or relationship for a loop; a fork starts'));
  assert.ok(!text('coordinate-plot').includes('use a bar-chart') && text('coordinate-plot').includes('draw it as a line series with its points in order; a line\'s x is a quantity') && text('coordinate-plot', 'bar-chart').includes('use a bar-chart (grouped when comparing series), not a line; a line\'s x'));
  assert.ok(text('tree').includes('must show the structure itself.') && !text('tree').includes('an optional flow') && text('tree', 'flow').includes('must show the structure itself; an optional flow can explain additional steps but cannot replace it.'));
  assert.ok(text('bar-chart').includes('optional caption 140.') && text('flow').includes('optional caption 140, flow node label 60 and edge label 30.'));
  // a sentence about several kinds: sent whole when any one is allowed
  assert.ok(text('timeline').includes('and a teaching matrix for highlighted data cells.') && text('matrix').includes('Use a scaled-lanes timeline') && !text('tree').includes('scaled-lanes'));
  assert.ok(text('comparison').includes('Use comparison visual panels') && text('transformation').includes('These compositions contain') && !text('flow').includes('compositions'));
});

test('the loader reads a kind mark, refuses a half one, and a mark that names no kind stops the build of the text', () => {
  assert.equal(parsePromptText('t.md', '{% block a %}x{% when flow tree %}y{% endwhen %}z{% endblock %}').blocks.a, 'x{% when flow tree %}y{% endwhen %}z');
  assert.throws(() => parsePromptText('t.md', '{% block a %}x{% when flow %}y{% endblock %}'), /unknown or unclosed marker/);
  assert.throws(() => parsePromptText('t.md', '{% block a %}x{% endwhen %}{% endblock %}'), /unknown or unclosed marker/);
  assert.equal(keepWhen('a{% when flow tree %}b{% endwhen %}c', new Set(['tree'])), 'abc');
  assert.equal(keepWhen('a{% when flow tree %}b{% endwhen %}c', new Set(['cycle'])), 'ac');
  assert.equal(keepWhen('a{% when flow %}b{% endwhen %}c', null), 'abc');
  assert.deepEqual(markedKinds('a{% when flow tree %}b{% endwhen %}{% when cycle %}c{% endwhen %}'), ['flow', 'tree', 'cycle']);
  for (const [name, { text }] of Object.entries(EXPLANATION_PROMPT_FILES)) for (const kind of markedKinds(text)) assert.ok(SCHEMA_KINDS.includes(kind), `${name} names ${kind}`);
});

test('the mark syntax occurs in no file of the control plane source but the loader, the kinds module and the folder of entries', () => {
  const src = new URL('../src/', import.meta.url);
  const files = (dir = '') => readdirSync(new URL(dir, src), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(`${dir}${entry.name}/`) : [`${dir}${entry.name}`]);
  const holders = files().filter(path => /\.(js|mjs|md)$/.test(path) && /\{% (?:end)?when\b/.test(readFileSync(new URL(path, src), 'utf8'))).sort();
  assert.deepEqual(holders, ['explanation-kinds.js', 'explanation-prompt.js', ...Object.keys(EXPLANATION_PROMPT_FILES).filter(name => /\{% (?:end)?when\b/.test(EXPLANATION_PROMPT_FILES[name].text)).map(name => `prompts/explanation/${name}`), 'explanation-prompts.generated.js'].sort());
});

test('the files and the schema agree: one entry per diagram kind of the answer schema but tensor, in the files KIND_ORDER lists, and nothing else in the folder', () => {
  const folder = Object.keys(EXPLANATION_PROMPT_FILES).filter(name => name.startsWith('explanation-diagram-kinds/')).sort();
  assert.deepEqual(folder, [...KIND_ORDER.map(entryFile), SHARED_FILE].sort());
  assert.equal(new Set(KIND_ORDER).size, KIND_ORDER.length);
  const request = prepareArtifactAuthorRequest({ SMALL_ENV: 'test' }, { command: 'explanation', args: 'How does a cache work?' });
  const schema = request.body.tools[0].input_schema, visuals = schema.properties.visuals.items, spec = (visuals.oneOf ?? visuals.anyOf).find(v => v.properties.spec).properties.spec;
  const union = spec.properties.diagram, inSchema = (union.oneOf ?? union.anyOf).map(branch => branch.properties.kind.const);
  assert.deepEqual([...inSchema].sort(), [...SCHEMA_KINDS].sort());
});

// ---- requests: the kinds the schema allows, read off the schema of the request by a walker of the test's own (a plan's kinds, and what a comparison or a transformation allows inside)
function schemaKinds(schema) {
  const visuals = schema.properties.visuals.items, spec = (visuals.oneOf ?? visuals.anyOf).find(v => v.properties.spec).properties.spec;
  const union = spec.properties.diagram, branches = union.oneOf ?? union.anyOf, kinds = new Set(branches.map(branch => branch.properties.kind.const));
  const inside = (node, depth = 0) => {
    if (!node || typeof node !== 'object') return;
    const kind = node.properties?.kind?.const;
    if (typeof kind === 'string' && depth > 0) { kinds.add(kind); if (kind === 'block-stack') return; }
    for (const value of Object.values(node)) inside(value, depth + 1);
  };
  for (const branch of branches) if (['comparison', 'transformation'].includes(branch.properties.kind.const)) for (const value of Object.values(branch)) inside(value, 1);
  return kinds;
}
const FAST = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const TOOLS = { SMALL_ENV: 'test', EXPLANATION_INTERACTIONS: 'true' };
const answers = (kind, more = {}) => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 }, ...more });
const quietly = run => { const log = console.log; console.log = () => {}; try { return run(); } finally { console.log = log; } };
const build = (env, input) => quietly(() => prepareArtifactAuthorRequest(env, planWithReferenceKind({ command: 'explanation', selection: null, context: null, ...input })).body);
const TOPK = 'Does top-k filtering affect the reported probability of the chosen token?';

const withRepair = body => ({ ...body, messages: [...body.messages, { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'make_explanation', input: {} }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'a problem' }] }] });

test('the request: a planned card\'s part 4 is the text of the kinds its schema allows, a card with no plan\'s is the live file; the fallback request and the repair carry the same text; parts 1 to 3 do not change', () => {
  const plain = build(FAST, { args: TOPK, depth: 'balanced' }), plainText = part4(plain.tools[0].description);
  assert.equal(plainText, TODAY, 'no plan: explanation-diagram-kinds.md as it is');
  for (const request of [plain, withRepair(plain)]) for (const provider of ['google', 'fireworks']) assert.equal(part4(stepRequest({ provider, model: 'm' }, 'low', request).messages[0].content), TODAY, `no plan ${provider} ${request === plain ? 'author' : 'repair'}`);
  const plans = {
    bar: planFromAnswers(answers('bar-chart'), 'balanced'),
    two: planFromAnswers({ ...answers('flow'), kind: { choice: 'flow', confidence: 0.4, probabilities: { flow: 0.4, tree: 0.35 } } }, 'balanced'),
    comparison: planFromAnswers(answers('comparison'), 'balanced'), transformation: planFromAnswers(answers('transformation'), 'balanced'), tensor: planFromAnswers(answers('tensor'), 'balanced'),
  };
  for (const [name, plan] of Object.entries(plans)) {
    const body = build(FAST, { args: TOPK, depth: 'balanced', plan, planned: true }), allowed = schemaKinds(body.tools[0].input_schema);
    assert.deepEqual(allowedKinds(body.tools[0].input_schema), allowed, name);
    assert.equal(part4(body.tools[0].description), explanationKindsText(allowed), name);
    assert.equal(body.tools[0].description.slice(0, body.tools[0].description.indexOf(HEAD)), plain.tools[0].description.slice(0, plain.tools[0].description.indexOf(HEAD)), `${name}: everything before part 4 is the same`);
    const repair = withRepair(body);
    for (const request of [body, repair]) for (const provider of ['google', 'fireworks']) {
      const system = stepRequest({ provider, model: 'm' }, 'low', request).messages[0].content;
      assert.equal(system, assembledSystem(request), `${name} ${provider}`);
      assert.equal(part4(system), explanationKindsText(allowed), `${name} ${provider} ${request === repair ? 'repair' : 'author'}`);
    }
  }
  const bar = part4(build(FAST, { args: TOPK, depth: 'balanced', plan: plans.bar, planned: true }).tools[0].description);
  assert.ok(bar.length < plainText.length / 5 && bar.includes('bar-chart for comparing quantities') && !bar.includes('coordinate-plot for'));
  // the tool route is not narrowed (its schema is the whole one), and a picture-only plan is left as it is until its own task
  assert.equal(part4(build(TOOLS, { args: TOPK, depth: 'balanced', plan: plans.bar, planned: true }).tools[0].description), TODAY);
  const picture = planFromAnswers({ ...answers('flow'), visualType: { choice: 'picture', confidence: 0.9 } }, 'balanced');
  assert.equal(part4(build(FAST, { args: TOPK, depth: 'balanced', plan: picture, planned: true }).tools[0].description), TODAY);
});

test('the tool description holds part 4 once, and a schema that was not narrowed leaves it alone', () => {
  const description = `before\n\n${TODAY}\n\nafter`;
  assert.equal(narrowKindsText(description, null), description);
  const cut = narrowKindsText(description, new Set(['bar-chart']));
  assert.ok(cut.startsWith('before\n\n') && cut.endsWith('\n\nafter') && cut.includes(explanationKindsText(new Set(['bar-chart']))) && cut.length < description.length - 5000);
  assert.throws(() => narrowKindsText('no kinds text here', new Set(['flow'])), /exactly once/);
  assert.throws(() => narrowKindsText(`${description}${TODAY}`, new Set(['flow'])), /exactly once/);
});

test('every prompt of the reference library: a planned request is sent the entries of the kinds its schema allows, and a request with no plan the live file', () => {
  const log = console.log; console.log = () => {};
  let planned = 0, plainChecked = 0, narrowed = 0;
  try {
    for (const ref of diagramReferences) for (const prompt of ref.prompts) {
      // a two-panel reference is kind "panels", which no plan can name (the planner offers comparison for it)
      const kind = ref.spec.diagram.kind === 'panels' ? 'comparison' : ref.spec.diagram.kind, input = { command: 'explanation', args: prompt, selection: null, context: null, depth: 'balanced' };
      const body = prepareArtifactAuthorRequest(FAST, planWithReferenceKind({ ...input, requestSeed: 'bench-1-1', plan: planFromAnswers(answers(kind), 'balanced') })).body;
      const allowed = schemaKinds(body.tools[0].input_schema), text = part4(body.tools[0].description);
      assert.equal(text, explanationKindsText(allowed), `${ref.id}: ${prompt.slice(0, 50)}`);
      for (const entry of SCHEMA_KINDS) {
        if (!Object.hasOwn(EXPLANATION_PROMPT_FILES, entryFile(entry))) continue;
        const own = hasPromptBlock(entryFile(entry), 'clause') ? promptBlock(entryFile(entry), 'clause') : promptBlock(entryFile(entry), 'sentences').split('\n')[0];
        assert.equal(text.includes(keepWhen(own, new Set(SCHEMA_KINDS)).slice(0, 48)), allowed.has(entry), `${ref.id}: the ${entry} entry`);
      }
      planned++; if (allowed.size < SCHEMA_KINDS.length) narrowed++;
      if (planned % 10 === 0) { assert.equal(part4(prepareArtifactAuthorRequest(FAST, planWithReferenceKind(input)).body.tools[0].description), TODAY, ref.id); plainChecked++; }
    }
  } finally { console.log = log; }
  assert.equal(planned, 742);
  assert.equal(plainChecked, 74);
  assert.ok(narrowed > 700, `${narrowed} of 742 planned requests were narrowed`);
});
