// M2 on main 08eab4313 (M1): copy of C:/s/sj-text-out/make-md.mjs, adapted only to cut M1's declared-reference heading into explanation-examples.md (block "declared").
// One-off: writes the eight section files from the LIVE strings of the main tree (so no character is typed by hand), then proves
// each piece occurs exactly once in the strings it was cut from. usage: node make-md.mjs <mainRoot> <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [root, outDir] = process.argv.slice(2);
const imp = p => import('file:///' + root + '/packages/control-plane/' + p);
const log = console.log; console.log = () => {};
const prim = await imp('src/learn-primitives.js'), agents = await imp('src/agents/learn-artifact.js'), refs = await imp('src/explanation-references.js');
const depth = await imp('src/chat-depth.js'), inter = await imp('src/explanation-interactions.js'), fc = await imp('src/explanation-fast-chain.js');
console.log = log;
const once = (hay, needle) => { assert.equal(hay.split(needle).length - 1, 1, `occurs once: ${needle.slice(0, 50)}`); return hay.indexOf(needle); };
const blk = (name, text) => { assert.ok(!text.startsWith('\n') && !text.endsWith('\n'), name); assert.ok(!/\{% (end)?block/.test(text), name); return `{% block ${name} %}\n${text}\n{% endblock %}`; };
const files = {};

// 1. opening: INTRO, TOOL_RULES, DATA_RULE (cut from the two system heads), the tool's about line
const tools = agents.explanationSystem('tools'), schema = agents.explanationSystem('json_schema');
const intro = schema.slice(0, schema.indexOf('\n')), dataRule = schema.slice(intro.length + 1);
assert.equal(tools, `${intro}\n${tools.slice(intro.length + 1, tools.length - dataRule.length)}${dataRule}`);
const toolRules = tools.slice(intro.length + 1, tools.length - dataRule.length);
assert.ok(toolRules.endsWith('\n') && !toolRules.endsWith('\n\n'));
const about = prim.PRIMITIVES.explanation.about;
files['explanation-opening.md'] = [blk('intro', intro), blk('tool-rules', toolRules.slice(0, -1)), blk('data-rule', dataRule), blk('about', about)].join('\n\n') + '\n';

// 2-4. the three sections of EXPLANATION_GUIDANCE
const G = prim.EXPLANATION_GUIDANCE, H2 = '\n\n# Numbers and maths\n', H3 = '\n\n# Diagram kinds and their fields\n';
const i2 = once(G, H2), i3 = once(G, H3);
const layout = G.slice(0, i2), numbers = G.slice(i2 + 2, i3), kinds = G.slice(i3 + 2);
assert.ok(layout.startsWith('# Card layout\n'));
files['explanation-card-layout.md'] = layout + '\n';
const { MATH_FORMAT } = await import('file:///' + root + '/packages/control-plane/src/agents/math-format.js');
once(numbers, agents.NUMBER_RULE); once(numbers, MATH_FORMAT);
files['explanation-numbers-and-maths.md'] = numbers.replace(agents.NUMBER_RULE, () => `{% block number-rule %}${agents.NUMBER_RULE}{% endblock %}`).replace(MATH_FORMAT, () => '{% slot math-format %}') + '\n';
files['explanation-diagram-kinds.md'] = [blk('kinds', kinds), blk('closing', refs.PHASE02_DIAGRAM_GUIDANCE)].join('\n\n') + '\n';

// 5. depth
const L = depth.EXPLANATION_DEPTH_LINES, target = depth.explanationTarget('balanced');
const budgetAt = target.indexOf('Budget: at most 450 characters');
const budget = target.slice(budgetAt).replace('450', '{% slot cap %}');
assert.equal(target, `${L.shared}\n\n${L.balanced}\n\n${L.hint}\n${target.slice(budgetAt)}`);
files['explanation-depth.md'] = [blk('lead-in', 'Based on the rules above, this card:'), '# Depth\n' + [blk('shared', L.shared), blk('brief', L.brief), blk('balanced', L.balanced), blk('detailed', L.detailed), blk('hint', L.hint), blk('budget', budget)].join('\n\n')].join('\n\n') + '\n';

// 6. visuals
const rules = prim.EXPLANATION_VISUAL_RULES, complete = prim.VISUAL_COMPLETE;
assert.ok(rules.endsWith(complete) && rules.slice(0, rules.length - complete.length).endsWith('tree. '));
assert.ok(prim.TOKEN_RULE.startsWith(' ') && prim.VISUAL_COMPLETE === prim.VISUAL_COMPLETE_BASE + prim.TOKEN_RULE);
const plan = "# Visuals for this card\nThis card's visuals: {% slot parts %}{% slot no-diagram %}.{% slot second-visual %}{% slot depth-treatment %} {% slot complete %}";
const small = (name, text) => `{% block ${name} %}${text}{% endblock %}`;
files['explanation-visuals.md'] = [
  blk('plan', plan),
  [small('picture', 'a picture'), small('kind', 'a {% slot kind %} diagram'), small('choose', 'a diagram of one of these kinds, the one that teaches the answer: {% slot kinds %}'), small('any', 'a diagram'),
    small('no-diagram', '(no diagram)'), small('second-visual', 'The question names two things: draw each one on its own, one visual per thing.'), small('depth-treatment', 'Depth treatment: {% slot treatment %}.')].join('\n'),
  blk('no-plan', rules.slice(0, rules.length - complete.length) + '{% slot complete %}'),
  blk('complete', prim.VISUAL_COMPLETE_BASE), blk('token-rule', prim.TOKEN_RULE.slice(1)),
].join('\n\n') + '\n';

// 7. examples: the two heading texts, without the newline the code puts before and after
const probe = refs.diagramReferenceContext([{ id: 'x', useWhen: 'u', spec: { version: 1, diagram: { kind: 'flow', title: 't' } } }]);
const storedHeading = probe.slice(1, probe.indexOf('{"id"') - 1);
assert.ok(probe.startsWith('\n# Examples\n') && storedHeading.startsWith('# Examples\nApproved') && storedHeading.endsWith('visual count.'));
const seeded = refs.SEEDED_EXAMPLES_HEADING;
assert.ok(seeded.startsWith('\n# Examples\n') && seeded.endsWith('\n'));
// M1 (release 171, main 08eab4313): a shown reference that DECLARES a calculation gets its own heading text (explanation-references.js DECLARED_HEADING, not exported). Cut from a
// declared probe with no request seed and no function, so neither of the two added sentences (starting numbers; who computes the results) is in it.
const declaredProbe = refs.diagramReferenceContext([{ id: 'x', useWhen: 'u', calculation: { none: true }, spec: { version: 1, diagram: { kind: 'flow', title: 't' } } }]);
const declaredHeading = declaredProbe.slice(1, declaredProbe.indexOf('{"id"') - 1);
assert.ok(declaredProbe.startsWith('\n# Examples\n') && declaredHeading.startsWith('# Examples\nApproved') && declaredHeading.endsWith('choose your own.') && declaredHeading !== storedHeading);
files['explanation-examples.md'] = [blk('stored', storedHeading), blk('seeded', seeded.slice(1, -1)), blk('declared', declaredHeading)].join('\n\n') + '\n';

// 8. output format: the heading, the interaction guidance, the fast chain's closing format line
const probeSys = fc.assembledSystem({ system: '', tools: [{ name: 'make_explanation', description: 'D' }] }, { name: 'make_explanation', description: 'D' });
const addendum = probeSys.slice(probeSys.indexOf('# Output format') + '# Output format'.length);
assert.ok(addendum.startsWith('\nAnswer format for this request'));
files['explanation-output-format.md'] = '# Output format\n' + [blk('interactions', inter.INTERACTION_GUIDANCE), blk('answer-format', addendum.slice(1))].join('\n') + '\n';

mkdirSync(outDir, { recursive: true });
for (const [name, text] of Object.entries(files)) writeFileSync(`${outDir}/${name}`, text, 'utf8');
console.log(Object.entries(files).map(([n, t]) => `${n}: ${t.length}`).join('\n'));
