// Brief 38 spec section 7.2: the joining, and the user-message builders. No prompt wording lives here: blueprint-prompt = general + depth + schema [+ examples], parts joined by one blank line.
import { GENERAL } from './general.js';
import { DEPTH_LABELS, DEPTH_PROMPTS } from './depth.js';
import { SCHEMA, schemaText } from './schema.js';
import { EXAMPLES } from './examples.js';
import { QUANTITIES, RANKED_QUANTITIES } from './quantities.js';

const join = parts => parts.filter(Boolean).join('\n\n');
const depthPrompt = depth => { if (!DEPTH_PROMPTS[depth]) throw new Error(`unknown depth "${depth}"`); return DEPTH_PROMPTS[depth]; };
// limits: the form's limits the answer is checked with (FORM_LIMITS_OFF with INTERACT_BLUEPRINT_LIMITS=off); unset, the prompt is as before
export const blueprintPrompt = (depth, limits) => join([GENERAL, depthPrompt(depth), limits ? schemaText(limits) : SCHEMA, EXAMPLES]);
export const quantitiesPrompt = depth => join([GENERAL, depthPrompt(depth), QUANTITIES]);
export const rankedQuantitiesPrompt = depth => join([GENERAL, depthPrompt(depth), RANKED_QUANTITIES]);

// 7.7: the blueprint call, complete (and the seeded arm's first call has the same user message)
export const blueprintMessage = (question, depth) => `Question: ${question}\nDepth: ${DEPTH_LABELS[depth]}`;
export const quantitiesMessage = blueprintMessage;
// 7.8: the seeded arm's second call: the settled relationship and quantities (roles as settled by code)
export const seededMessage = (question, depth, settled) => `${blueprintMessage(question, depth)}\n\nThe relationship and the quantities are already settled. Use them exactly as given, with these roles:\n${JSON.stringify(settled, null, 2)}`;
export const rankedDesignMessage = (question, depth, settled, learningGoal, playbackReason, controls) => join([
  seededMessage(question, depth, settled),
  'Use the following teaching goal and control reasons when choosing the visual evidence and writing the learner’s instructions. When playbackReason is null, use time.mode "none". When it names a sequence, use a timeline only if that sequence reveals evidence distinct from the sliders. Do not copy these Plan fields into the Blueprint.',
  JSON.stringify({ learningGoal, playbackReason, controls }, null, 2),
]);
// The correction of the first call (spec 7.8) when its answer broke a limit of the form: it says the first part of the blueprint (the relationship and the quantities), not the whole blueprint; `first` is quantitiesMessage, `previous` the model's own answer text exactly as returned; at most 12 problems
export const quantitiesCorrectionMessage = (first, previous, problems) => `${first}\n\nYour previous answer, the first part of the blueprint (the relationship and the quantities):\n${previous}\n\nThe program tested it and found these problems:\n${problems.slice(0, 12).map((problem, k) => `${k + 1}. ${problem}`).join('\n')}\n\nReturn the first part of the blueprint again, the relationship and the quantities, with these problems fixed. Change only what the problems require.`;
export const rankedQuantitiesCorrectionMessage = (first, previous, problems) => `${quantitiesCorrectionMessage(first, previous, problems)} Include the learningGoal, playbackReason and controlCandidates fields in the corrected Plan.`;
// 7.7: the correction call; `first` is the message of the first call (blueprintMessage, or seededMessage in the seeded arm), `previous` the model's own answer text exactly as returned; at most 12 problems
export const correctionMessage = (first, previous, problems) => `${first}\n\nYour previous blueprint:\n${previous}\n\nThe program tested it and found these problems:\n${problems.slice(0, 12).map((problem, k) => `${k + 1}. ${problem}`).join('\n')}\n\nReturn the whole blueprint again with these problems fixed. Change only what the problems require.`;
