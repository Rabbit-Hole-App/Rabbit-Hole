// The historical benchmark asks for the first two Blueprint fields. A live Plan also ranks controls and names the learning goal.
import { LIMITS as L } from '../../../../web/src/interact-blueprint.js';

const RELATIONSHIP = `relationship: what answers the question.
- statement: the rule, law or procedure, in one or two sentences (at most ${L.statement} characters)
- formula: its central equation as one line of TeX of at most ${L.formula} characters; null when there is none
- assumptions: ${L.assumptions[0]} to ${L.assumptions[1]} short sentences naming what is idealised or held fixed (at most ${L.assumption} characters each)`;

const QUANTITY_FIELDS = `quantities: every quantity that plays a part in the question, ${L.quantities[0]} to ${L.quantities[1]}, each { id, label, unit, role, meaning }.`;
const IDS = 'Ids are letters, digits and underscores, start with a letter, and are unique among the quantities.';

export const QUANTITIES = `## The first part of the blueprint

Return one JSON object with only the first two fields of the interactive-blueprint: the relationship and the quantities. The rest is written in a later step.

${RELATIONSHIP}

${QUANTITY_FIELDS} role is "control" for every quantity a learner could usefully change in a scene, "fixed" for one that stays constant, or "result" for one that is computed from the others. label is at most ${L.quantityLabel} characters, meaning at most ${L.meaning}. A later step keeps at most three of the controls.

${IDS}

Return the JSON object only.`;

export const RANKED_QUANTITIES = `## Plan the interaction

Return one JSON object with relationship, quantities, learningGoal, playbackReason and controlCandidates. Design will write the full Blueprint.

${RELATIONSHIP}

${QUANTITY_FIELDS} Give role "control" to candidate parameters the learner may change, "fixed" to constants, and "result" to computed quantities. label is at most ${L.quantityLabel} characters, meaning at most ${L.meaning}.

learningGoal: State one thing the learner can explain or predict after using this card. Tie it to the question and say which visible evidence the learner will use. Use at most ${L.goal} characters.

playbackReason: In at most ${L.goal} characters, say what temporal sequence the learner can follow that teaches the goal. Use null if the learner can discover the answer by changing parameters alone. Playback and its timeline are separate from the adjustable quantities. A time offset, progress slider or replay speed cannot be a second way to access the same states.

controlCandidates: In descending order of teaching value, give one { id, priority, reason } for each quantity marked "control".
- "required" means the request asks the learner to adjust it, or the learner cannot reach the stated goal without it.
- "useful" means it adds a distinct comparison that earns space on this card.
- "optional" means it can be fixed without losing a useful comparison. Presentation settings and duplicate controls belong here or can be left out.
- reason names what the learner changes and which visible result they compare. Use at most ${L.goal} characters.

The card keeps all required controls, then useful controls in your order, up to ${L.inputs[1]} in total. Optional controls become constants. Keep the learning goal small enough to fit the available controls. Return an empty list when a meaningful sequence alone teaches the goal, with its evidence in playbackReason.

${IDS}

Return the JSON object only.`;
