// Part 4 of the explanation author's system text, the diagram kinds and their fields (same-JSON task 2): one shared file and one entry per diagram kind, in
// src/prompts/explanation/explanation-diagram-kinds/. A planned card is sent the shared lines and the entries of the kinds its answer schema allows (explanation-references.js
// allowedKinds, read off the schema that was cut). A card with no plan is sent explanation-diagram-kinds.md unchanged (owner 2026-12-02: M3a is released for planned cards only; the
// regrouped text of every entry, explanationKindsText(), is parked). The folder and that file hold the same sentences (explanation-kinds.test.js). Code only picks and joins.
//   shared file blocks: heading, spec, kinds-lead, ids, labels, more-lead, several (sentences about two or more kinds, one per line, each marked), schema
//   entry file blocks:  clause (the kind's clause of a list, no closing punctuation), sentences (whole sentences, one per line); either may be missing
//   marks: `{% when kind ... %}text{% endwhen %}` keeps the text when at least one of the kinds is allowed (explanation-prompt.js keepWhen). In an entry it marks a span that points at another
//   kind ("use cycle or relationship for a loop"), which goes when that kind is not allowed; in the shared file it marks a sentence about several kinds, sent when any one of them is allowed.
//   A mark never changes a word: the marked text is cut whole, with its own separator inside the mark.
// The order of text, the same for every card (a card with fewer kinds is this text with the pieces of the kinds it lacks left out):
//   heading line, then one paragraph joined by single spaces: spec; "Kinds:" and the clauses of LIST_ONE joined by ", " and closed by "."; ids; labels; "Additional teaching layouts:" and
//   the clauses of LIST_TWO joined by "; " and closed by "."; the sentences of each entry in KIND_ORDER; the several-kind sentences in file order; schema. A list with no clause left is left out.
// KIND_ORDER is today's order of first appearance in the text this replaced: the Kinds list, the Additional teaching layouts list, then the two kinds named only in its closing sentences.
// A diagram kind with no entry file (tensor) adds nothing: its card gets the shared lines.
import { EXPLANATION_PROMPT_FILES } from './explanation-prompts.generated.js';
import { hasPromptBlock, keepWhen, markedKinds, promptBlock } from './explanation-prompt.js';

export const LIST_ONE = Object.freeze(['flow', 'comparison', 'timeline', 'sequence', 'matrix', 'layers', 'cycle', 'figure', 'tree', 'relationship', 'transformation', 'argument', 'number-line', 'coordinate-plot', 'bar-chart', 't-account', 'waterfall']);
export const LIST_TWO = Object.freeze(['heatmap', 'sample-set', 'histogram', 'box-plot']);
export const KIND_ORDER = Object.freeze([...LIST_ONE, ...LIST_TWO, 'block-stack', 'token-links']);
// The diagram kinds of the answer schema (tensor has no entry yet: owner 2026-11-19, its wording is not approved).
export const SCHEMA_KINDS = Object.freeze([...KIND_ORDER, 'tensor']);

const FOLDER = 'explanation-diagram-kinds/';
export const SHARED_FILE = `${FOLDER}explanation-kinds-shared.md`;
export const entryFile = kind => `${FOLDER}explanation-kind-${kind}.md`;
const hasEntry = kind => Object.hasOwn(EXPLANATION_PROMPT_FILES, entryFile(kind));

// A mark that names no kind would drop its text from every planned card without a sound, so it stops the build of the worker instead.
for (const name of Object.keys(EXPLANATION_PROMPT_FILES).filter(name => name.startsWith(FOLDER))) {
  const unknown = markedKinds(EXPLANATION_PROMPT_FILES[name].text).filter(kind => !SCHEMA_KINDS.includes(kind));
  if (unknown.length) throw new Error(`${name} names no diagram kind: ${unknown.join(', ')}`);
}

const lines = text => text.split('\n').filter(Boolean);
const piece = (file, block, allowed) => (hasPromptBlock(file, block) ? lines(keepWhen(promptBlock(file, block), allowed)) : []);

// allowed: a Set of diagram kinds, or null for every entry (no request is sent that text: a card with no plan gets UNPLANNED_KINDS_TEXT).
export function explanationKindsText(allowed = null) {
  const shared = block => promptBlock(SHARED_FILE, block);
  const sends = kind => !allowed || allowed.has(kind);
  const list = (lead, kinds, joiner) => { const clauses = kinds.filter(sends).flatMap(kind => (hasEntry(kind) ? piece(entryFile(kind), 'clause', allowed) : [])); return clauses.length ? [`${shared(lead)} ${clauses.join(joiner)}.`] : []; };
  const parts = [
    shared('spec'),
    ...list('kinds-lead', LIST_ONE, ', '),
    shared('ids'),
    keepWhen(shared('labels'), allowed),
    ...list('more-lead', LIST_TWO, '; '),
    ...KIND_ORDER.filter(sends).filter(hasEntry).flatMap(kind => piece(entryFile(kind), 'sentences', allowed)),
    ...piece(SHARED_FILE, 'several', allowed),
    shared('schema'),
  ];
  return `${shared('heading')}\n${parts.join(' ')}`;
}

// Part 4 as a card with no plan is sent it: explanation-diagram-kinds.md's kinds block (the end of EXPLANATION_GUIDANCE), one space, its closing block (learn-artifact.js explanationTail).
export const UNPLANNED_KINDS_TEXT = `${promptBlock('explanation-diagram-kinds.md', 'kinds')} ${promptBlock('explanation-diagram-kinds.md', 'closing')}`;

// The tool description with its part 4 (UNPLANNED_KINDS_TEXT) replaced by the entries of the kinds the card's schema allows; a null set leaves it as it is.
export function narrowKindsText(description, allowed) {
  if (!allowed) return description;
  const whole = UNPLANNED_KINDS_TEXT;
  if (description.split(whole).length !== 2) throw new Error('the tool description does not hold the diagram kinds text exactly once');
  return description.replace(whole, () => explanationKindsText(allowed));
}
