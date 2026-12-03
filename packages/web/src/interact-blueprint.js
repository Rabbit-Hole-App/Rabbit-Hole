// The interactive-blueprint (Brief 38, docs/features/interact/interactive-blueprint.md section 4): the one form every scene is written in, as a strict zod schema.
// The FULL form carries every option, built or named; BUILT lists the options this test builds. The schema sent to the model (providerSchema) is the form restricted to BUILT,
// its fields in the form's order, which is the order of the reasoning. A named option is parsed by FULL and refused by BUILT; the checker answers it "not built yet".
// The reference is docs/features/interact/interactive-blueprint.schema.json: this file must accept and refuse the same forms (interact-blueprint.test.mjs).
// No subject appears anywhere in this file.
import { z } from 'zod';

// Every limit of section 4 in one table (the prompt file schema.js is tested against it). A text limit is only ever lowered, never raised, without the owner (section 4.12). Owner, 2026-11-24: formula 40 to 200, the engine's own limit for a formula run (explain-program/contract.js CONTRACT_LIMITS.text); a formula is not limited by the card's boxes, the card makes room for it. The two reference schemas follow.
export const LIMITS = Object.freeze({
  id: 32,
  statement: 300, formula: 200, assumptions: [1, 3], assumption: 120,
  quantities: [2, 10], quantityLabel: 24, quantityUnit: 16, meaning: 120,
  things: [1, 4], thingLabel: 16,
  inputs: [1, 3], inputLabel: 24, inputUnit: 16, options: [2, 8], optionLabel: 24, optionValue: 32, items: [2, 12], itemLabel: 24,
  duration: [2, 20], timeLabel: 20, timeUnit: 6, steps: [2, 40],
  code: [20, 3000], outputs: [1, 24], outputUnit: 16, listLength: [2, 12], gridSide: [1, 8], sweeps: [0, 2],
  parts: [1, 12], rows: [1, 78], pictureUnit: 16, partText: 24, arrowLabel: 4, mark: 2, decimals: [0, 3],
  title: 30, axisLabel: 20, axisUnit: 6, series: [1, 3], seriesLabel: 12, kindLabel: 42, kindLabels: [2, 12],
  values: [1, 4], valueLabel: 12, valueUnit: 6,
  always: [0, 3], cases: [0, 4], line: 36,
  claims: [2, 6], at: [1, 3],
  lessonTitle: 60, description: [130, 200], instructions: 300, goal: 200,
});
// Owner, 2026-12-02: with INTERACT_BLUEPRINT_LIMITS=off (8879 only, interact-blueprint-limits.js) the math function may be up to 8,000 characters with up to 48 outputs; check 1, the schema sent to the model and the
// prompt are all made from this table then. Unset, LIMITS everywhere. Owner, 2026-12-03: the parts picture may hold up to 48 parts then (12 left a 20-point table undrawn).
// The rows of a dots part (owner, 2026-12-03): each row is one object of the frame and the host takes 130 a frame; the fullest frame of the blocks-1203 cards had 52 (job ej_6e46ea786d6549279fbae9a21a4a83a6), so 130 - 52 = 78.
// With the switch off a list may be as long as a dots part (a value a row).
export const ROWS_MAX = 78;
export const FORM_LIMITS_OFF = Object.freeze({ ...LIMITS, code: Object.freeze([LIMITS.code[0], 8000]), outputs: Object.freeze([LIMITS.outputs[0], 48]), parts: Object.freeze([LIMITS.parts[0], 48]), listLength: Object.freeze([LIMITS.listLength[0], ROWS_MAX]) });
// Owner, 2026-12-03 (later): with the switch off a size limit never fails a card. An answer over a maximum of FORM_LIMITS_OFF is accepted as it is and checked 2 to 9, each overflow a note in the job record with its path, the
// limit and the actual size (interact-blueprint-check.js); a card made so is admitted (interact-templates/blueprint-schema.js). A maximum stays hard only where the engine or the drawing breaks beyond it (HARD_LIMITS, each
// with what breaks); every other maximum is lifted (FORM_LIMITS_NOTED). Minimums, missing fields, wrong types and unknown ids stay check 1 problems. With the switch on nothing changes.
export const HARD_LIMITS = Object.freeze({
  rows: ROWS_MAX, listLength: ROWS_MAX, // a row is one object of the frame and the host refuses a frame of more than 130 (see ROWS_MAX)
  things: 4, // four colours: THING_ROLES (interact-blueprint-constants.js) has four roles, one a thing
  inputs: 4, // the sealed manifest takes at most 4 inputs (explain-program/contract.js CONTRACT_LIMITS.inputs)
  options: 8, // the manifest takes at most 8 options a select (CONTRACT_LIMITS.options)
  inputLabel: 60, optionLabel: 60, // the manifest's input and option labels are plain(60)
  inputUnit: 16, pictureUnit: 16, // the manifest's input unit and sdk.axis's unit are at most 16 characters
  assumptions: 8, assumption: 300, // the manifest holds at most 8 assumptions of 300 characters (and the card's Formula and assumptions row the same)
  duration: 120, // the timeline is at most 120 s (CONTRACT_LIMITS.duration)
  partText: 200, arrowLabel: 200, mark: 200, // a frame text is at most 200 characters (CONTRACT_LIMITS.text)
  valueLabel: 150, valueUnit: 30, // a value box draws "label: number unit" as one frame text of at most 200 characters
  line: 180, // a line is drawn as a frame text, and the answer line as math in bold (boldLine adds 18 characters and escapes), at most 200
  decimals: 100, // Number.prototype.toFixed takes 0 to 100 digits
  title: 90, axisLabel: 36, axisUnit: 12, seriesLabel: 42, series: 3, // the /explain plot parser: title 90, axis label 36, unit 12, a line's label 42 shown characters, at most 3 lines (tutor-diagrams/spec.js, FIGURE_LIMITS.series)
  quantityLabel: 60, thingLabel: 60, timeLabel: 60, // the plan's labels are at most 60 characters (interact-plan.js PLAN_LIMITS.label)
  lessonTitle: 120, description: 500, instructions: 300, // the plan's title, card description and instructions (PLAN_LIMITS)
  statement: 1200, meaning: 1200, goal: 1100, // the plan's texts are at most 1,200 characters (PLAN_LIMITS.entry); a checkpoint line holds the goal after the control's name and value
});
const LIFTED = 100000; // a maximum that breaks nothing: the engine's own stops (the Program's 65,536 bytes, the 50 ms run, the host's 130 objects a frame) are checked when the card is built
export const FORM_LIMITS_NOTED = Object.freeze(Object.fromEntries(Object.entries(FORM_LIMITS_OFF).map(([key, limit]) => {
  const max = HARD_LIMITS[key] ?? LIFTED;
  return [key, Array.isArray(limit) ? Object.freeze([limit[0], Math.max(limit[1], max)]) : Math.max(limit, max)];
})));

// The full set of options, and the subset this test builds (section 4.13). Every list names what a field may take.
export const FULL = Object.freeze({
  inputs: ['number', 'select', 'boolean', 'index'],
  time: ['continuous', 'steps', 'none'],
  outputs: ['number', 'flag', 'text', 'index', 'list', 'textList', 'grid'],
  sweeps: true,
  main: ['parts', 'coordinate-plot', 'bar-chart', 'heatmap', 'token-links'],
  panel: ['parts', 'coordinate-plot', 'bar-chart', 'heatmap', 'token-links'],
  parts: ['line', 'dot', 'arrow', 'trace', 'label', 'rect', 'number', 'curve', 'dots'],
  labelFrom: true,
  plotStyles: ['line', 'scatter', 'step'], plotRange: true,
  claims: ['unchanged', 'increases', 'decreases', 'equal', 'sumsTo', 'between', 'holds'], claimTime: true,
});
export const BUILT = Object.freeze({
  inputs: ['number', 'select', 'boolean'],
  time: ['continuous', 'none'], // owner, 2026-12-03: a scene with no timeline (no Play bar; the checks sample one time)
  outputs: ['number', 'flag', 'text', 'list'], // owner, 2026-12-03: a list of numbers, one a row of a dots part
  sweeps: false,
  main: ['parts'],
  panel: ['coordinate-plot'],
  parts: ['line', 'dot', 'arrow', 'trace', 'label', 'rect', 'dots'],
  labelFrom: true, // owner, 2026-12-03: text outputs, a label's textFrom and a case's textFrom are built
  plotStyles: ['line'], plotRange: false,
  claims: ['unchanged', 'increases', 'decreases', 'equal'], claimTime: false,
});

const str = (min, max) => z.string().min(min).max(max);
const lit = value => z.literal(value);
const idRule = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,31}$/, 'an id starts with a letter and has at most 32 letters, digits or underscores');
const coordinate = z.union([z.number(), idRule]), point = z.tuple([coordinate, coordinate]);
const ids2 = z.tuple([idRule, idRule]);
const labelsOf = L => z.union([z.array(str(1, L.kindLabel)).min(L.kindLabels[0]).max(L.kindLabels[1]), idRule]);
const object = shape => z.object(shape).strict();
const some = (list, kinds) => kinds.filter(kind => list.includes(kind));
const choice = (name, members) => { if (!members.length) throw new Error(`the form has no ${name}`); return members.length === 1 ? members[0] : z.discriminatedUnion(name === 'time' ? 'mode' : name === 'output' ? 'kind' : 'type', members); };

const settingValue = z.union([z.number(), z.string(), z.boolean()]);
const atOf = L => z.array(object({ input: idRule, value: settingValue })).min(L.at[0]).max(L.at[1]);

function inputs(o, L) {
  const all = {
    number: object({ type: lit('number'), id: idRule, label: str(1, L.inputLabel), unit: str(0, L.inputUnit), min: z.number(), max: z.number(), default: z.number(), step: z.number().gt(0) }),
    select: object({ type: lit('select'), id: idRule, label: str(1, L.inputLabel), options: z.array(object({ value: z.string().regex(/^[A-Za-z0-9_.-]{1,32}$/), label: str(1, L.optionLabel) })).min(L.options[0]).max(L.options[1]), default: z.string() }),
    boolean: object({ type: lit('boolean'), id: idRule, label: str(1, L.inputLabel), default: z.boolean() }),
    index: object({ type: lit('index'), id: idRule, label: str(1, L.inputLabel), items: z.array(str(1, L.itemLabel)).min(L.items[0]).max(L.items[1]), default: z.number().int().min(0) }),
  };
  return choice('type', some(o.inputs, Object.keys(all)).map(kind => all[kind]));
}

function time(o, L) {
  const all = {
    continuous: object({ mode: lit('continuous'), duration: z.number().min(L.duration[0]).max(L.duration[1]), label: str(1, L.timeLabel), unit: str(1, L.timeUnit) }),
    steps: object({ mode: lit('steps'), count: z.number().int().min(L.steps[0]).max(L.steps[1]), label: str(1, L.timeLabel) }),
    none: object({ mode: lit('none') }),
  };
  return choice('time', some(o.time, Object.keys(all)).map(kind => all[kind]));
}

function outputs(o, L) {
  const base = kind => ({ id: idRule, unit: str(0, L.outputUnit), meaning: str(1, L.meaning), kind: lit(kind) });
  const sized = kind => object({ ...base(kind), length: z.number().int().min(L.listLength[0]).max(L.listLength[1]).optional(), maxLength: z.number().int().min(L.listLength[0]).max(L.listLength[1]).optional() })
    .refine(out => (out.length === undefined) !== (out.maxLength === undefined), 'a list declares length (a fixed count) or maxLength (a count that changes), one of the two');
  const all = {
    number: object(base('number')), flag: object(base('flag')), text: object(base('text')), index: object(base('index')),
    list: sized('list'), textList: sized('textList'),
    grid: object({ ...base('grid'), rows: z.number().int().min(L.gridSide[0]).max(L.gridSide[1]), columns: z.number().int().min(L.gridSide[0]).max(L.gridSide[1]) }),
  };
  return choice('output', some(o.outputs, Object.keys(all)).map(kind => all[kind]));
}

function parts(o, L) {
  // when (owner, 2026-12-03): the id of a flag output; the part is drawn only while that flag is true
  const of = { of: idRule.optional(), when: idRule.optional() };
  const all = {
    line: object({ type: lit('line'), id: idRule, from: point, to: point, ...of }),
    dot: object({ type: lit('dot'), id: idRule, at: point, size: z.union([z.enum(['small', 'medium', 'large']), idRule]), mark: str(1, L.mark).optional(), ...of }), // mark: 1 or 2 characters drawn centred in the dot
    arrow: object({ type: lit('arrow'), id: idRule, from: point, to: point, label: str(1, L.arrowLabel).optional(), ...of }),
    trace: object({ type: lit('trace'), id: idRule, at: ids2, ...of }),
    label: o.labelFrom
      ? object({ type: lit('label'), id: idRule, near: idRule, text: str(1, L.partText).optional(), textFrom: idRule.optional(), ...of }).refine(part => (part.text === undefined) !== (part.textFrom === undefined), 'a label has text (fixed) or textFrom (an output), one of the two')
      : object({ type: lit('label'), id: idRule, near: idRule, text: str(1, L.partText), ...of }),
    rect: object({ type: lit('rect'), id: idRule, at: point, size: point, ...of }),
    number: object({ type: lit('number'), id: idRule, at: point, value: idRule, decimals: z.number().int().min(L.decimals[0]).max(L.decimals[1]), ...of }),
    curve: object({ type: lit('curve'), id: idRule, over: idRule, y: idRule, ...of }),
    // dots (owner, 2026-12-03): a table of items typed once, one part. Each row is a small dot at its typed coordinates, in the colour of the thing it is of, with its mark; the function reads the same rows as
    // inputs.<id>, an array of { x, y, of }. shown: a list output, row k drawn while its value is not 0. thingFrom: a list output, its value for row k the index (in things order) of the thing whose colour the row takes.
    dots: object({ type: lit('dots'), id: idRule, rows: z.array(object({ at: z.tuple([z.number(), z.number()]), of: idRule, mark: str(1, L.mark).optional() })).min(L.rows[0]).max(L.rows[1]),
      shown: idRule.optional(), thingFrom: idRule.optional(), when: idRule.optional() }),
  };
  return choice('type', some(o.parts, Object.keys(all)).map(kind => all[kind]));
}

function picture(o, where, L) {
  const title = str(1, L.title), labels = labelsOf(L), members = [];
  const kinds = {
    // axes (owner, 2026-12-03): code draws an x and a y axis with tick numbers from the picture's own coordinate range and these two titles
    'parts': () => object({ type: lit('parts'), unit: str(0, L.pictureUnit), parts: z.array(parts(o, L)).min(L.parts[0]).max(L.parts[1]), axes: object({ x: object({ label: str(1, L.axisLabel) }), y: object({ label: str(1, L.axisLabel) }) }).optional() }),
    'coordinate-plot': () => object({ type: lit('kind'), kind: lit('coordinate-plot'), title,
      x: object({ over: z.union([lit('time'), idRule]), label: str(1, L.axisLabel), unit: str(0, L.axisUnit) }),
      y: object({ label: str(1, L.axisLabel), unit: str(0, L.axisUnit), ...(o.plotRange ? { range: z.tuple([z.number(), z.number()]).optional() } : {}) }),
      series: z.array(object({ value: idRule, label: str(1, L.seriesLabel), of: idRule, style: z.enum(o.plotStyles) })).min(L.series[0]).max(L.series[1]) }),
    'bar-chart': () => object({ type: lit('kind'), kind: lit('bar-chart'), title, unit: str(0, L.axisUnit), labels, values: idRule, highlight: idRule.optional() }),
    'heatmap': () => object({ type: lit('kind'), kind: lit('heatmap'), title, rowLabels: labels, columnLabels: labels, cells: idRule, highlight: ids2.optional() }),
    'token-links': () => object({ type: lit('kind'), kind: lit('token-links'), title, source: labels, target: labels, picked: idRule, weights: idRule }),
  };
  for (const kind of some(o[where], Object.keys(kinds))) members.push(kinds[kind]());
  // parts and kind share the discriminator "type"; a kind picture is told apart by "kind" inside it
  const kindMembers = members.filter(member => member.shape.type.value === 'kind'), partsMember = members.find(member => member.shape.type.value === 'parts');
  const kindUnion = kindMembers.length > 1 ? z.discriminatedUnion('kind', kindMembers) : kindMembers[0];
  return [partsMember, kindUnion].filter(Boolean).length > 1 ? z.union([partsMember, kindUnion]) : partsMember ?? kindUnion;
}

function claims(o, L) {
  const when = o.claimTime ? { atTime: z.enum(['start', 'end']).optional() } : {}, held = { at: atOf(L).optional() };
  const all = {
    unchanged: object({ type: lit('unchanged'), value: idRule, when: idRule, ...held, ...when }),
    increases: object({ type: lit('increases'), value: idRule, with: idRule, ...(o.claimTime ? { strict: z.boolean().optional() } : {}), ...held }),
    decreases: object({ type: lit('decreases'), value: idRule, with: idRule, ...(o.claimTime ? { strict: z.boolean().optional() } : {}), ...held }),
    equal: object({ type: lit('equal'), value: idRule, to: idRule, ...held, ...when }),
    sumsTo: object({ type: lit('sumsTo'), value: idRule, to: z.number(), ...held, ...when }),
    between: object({ type: lit('between'), value: idRule, min: z.number(), max: z.number(), ...held, ...when }),
    holds: object({ type: lit('holds'), value: idRule, ...held, ...when }),
  };
  return choice('type', some(o.claims, Object.keys(all)).map(kind => all[kind]));
}

// A case of the explanation: its flag and its line, fixed (text) or from a text output (textFrom), one of the two, as a label's (owner, 2026-12-03).
const caseOf = (o, L) => (o.labelFrom
  ? object({ when: idRule, text: str(1, L.line).optional(), textFrom: idRule.optional() }).refine(entry => (entry.text === undefined) !== (entry.textFrom === undefined), 'a case has text (fixed) or textFrom (a text output), one of the two')
  : object({ when: idRule, text: str(1, L.line) }));

// The relationship and the quantities: the first two fields, also the whole answer of the seeded arm's first call (section 7.8).
const relationshipOf = L => object({ statement: str(1, L.statement), formula: z.union([str(1, L.formula), z.null()]), assumptions: z.array(str(1, L.assumption)).min(L.assumptions[0]).max(L.assumptions[1]) });
const quantitiesOf = L => z.array(object({ id: idRule, label: str(1, L.quantityLabel), unit: str(0, L.quantityUnit), role: z.enum(['control', 'fixed', 'result']), meaning: str(1, L.meaning) })).min(L.quantities[0]).max(L.quantities[1]);
export const quantitiesSchema = object({ relationship: relationshipOf(LIMITS), quantities: quantitiesOf(LIMITS) });

// The form, in the order of the reasoning. options = FULL or BUILT. limits: LIMITS, FORM_LIMITS_OFF or FORM_LIMITS_NOTED; every number of the form is read from it.
export function blueprintSchema(options = BUILT, limits = LIMITS) {
  const o = options, L = limits;
  return object({
    version: lit(1),
    relationship: relationshipOf(L),
    quantities: quantitiesOf(L),
    things: z.array(object({ id: idRule, label: str(1, L.thingLabel) })).min(L.things[0]).max(L.things[1]),
    inputs: z.array(inputs(o, L)).min(L.inputs[0]).max(L.inputs[1]),
    time: time(o, L),
    math: object({
      code: str(L.code[0], L.code[1]),
      outputs: z.array(outputs(o, L)).min(L.outputs[0]).max(L.outputs[1]),
      ...(o.sweeps ? { sweeps: z.array(object({ id: idRule, min: z.number(), max: z.number(), default: z.number() })).min(L.sweeps[0]).max(L.sweeps[1]).optional() } : {}),
    }),
    pictures: object({ main: picture(o, 'main', L), panel: z.union([picture(o, 'panel', L), z.null()]) }),
    values: z.array(object({ value: idRule, label: str(1, L.valueLabel), unit: str(0, L.valueUnit).optional(), decimals: z.number().int().min(L.decimals[0]).max(L.decimals[1]).optional(), of: idRule })).min(L.values[0]).max(L.values[1]),
    explanation: object({ always: z.array(str(1, L.line)).min(L.always[0]).max(L.always[1]), cases: z.array(caseOf(o, L)).min(L.cases[0]).max(L.cases[1]), otherwise: str(1, L.line).optional() }),
    layout: object({ pictureCount: z.enum(['one', 'two']), runs: z.enum(['left-to-right', 'top-to-bottom', 'compact']), panelRole: z.enum(['none', 'records-main', 'equal', 'aligned']) }),
    claims: z.array(claims(o, L)).min(L.claims[0]).max(L.claims[1]),
    lesson: object({ title: str(1, L.lessonTitle), description: str(L.description[0], L.description[1]), instructions: str(1, L.instructions), goal: str(1, L.goal) }),
  });
}

export const FULL_SCHEMA = blueprintSchema(FULL), BUILT_SCHEMA = blueprintSchema(BUILT);

// The JSON schema sent to the model: the form restricted to BUILT, the fields in the form's order (zod keeps the order a shape is written in).
const toJson = schema => { const { $schema, ...json } = z.toJSONSchema(schema, { target: 'draft-7', io: 'input' }); return json; };
export const providerSchema = (limits = LIMITS) => toJson(limits === LIMITS ? BUILT_SCHEMA : blueprintSchema(BUILT, limits));
// The first call of the seeded arm: the first two fields only.
export const quantitiesProviderSchema = () => toJson(quantitiesSchema);

// parse -> { ok, value } or { ok: false, issues: [{ path, message, code }] }; path is the field path as text, "values[2].label".
export const pathText = path => path.reduce((text, key) => (typeof key === 'number' ? `${text}[${key}]` : text ? `${text}.${String(key)}` : String(key)), '');
export function parseBlueprint(value, schema = BUILT_SCHEMA) {
  const parsed = schema.safeParse(value);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, issues: parsed.error.issues.map(issue => ({ path: pathText(issue.path), message: issue.message, code: issue.code })) };
}
