// Owner, 2026-12-02: two limits that stop blueprint cards during testing, behind one switch. Unset (production never sets it), everything behaves as before.
//   server: INTERACT_BLUEPRINT_LIMITS=off (the stack's vars); browser: VITE_INTERACT_BLUEPRINT_LIMITS=off at build time.
// Limit 1, check 9 (the old layout module's rules, interact-blueprint-check.js checkLayout): off, its sentences go to the design record's notes, never to the model.
// Limit 2, the Program's size (explain-program/contract.js CONTRACT_LIMITS.sourceBytes, 16,384 bytes): off, a blueprint card's Program of up to 65,536 bytes is accepted where it is
// tested (Build's frame check), sealed (the server's validation), run headless and run in the browser. Nothing derived from the number (FAST_BUILD_TOKENS and the like) changes.
// Owner, 2026-12-02, later: the same switch raises the math function's limits to 8,000 characters and 48 outputs (interact-blueprint.js FORM_LIMITS_OFF: check 1, the schema sent, the prompt, the card's data) and the
// Design call's output allowance to the model's largest (interact-models.js withBlueprintSettings). Design's thinking effort has its own setting there, INTERACT_BLUEPRINT_DESIGN_EFFORT.
import { CONTRACT_LIMITS } from './explain-program/contract.js';
import { LIMITS } from './explain-program/limits.js';

export const LIMITS_OFF_SOURCE_BYTES = 65536;
export const blueprintLimitsOff = env => env?.INTERACT_BLUEPRINT_LIMITS === 'off';
// the source size for a blueprint card's Program: the contract's, or the raised one with the limits off
export const blueprintSourceBytes = off => (off ? LIMITS_OFF_SOURCE_BYTES : CONTRACT_LIMITS.sourceBytes);
// the runtime limits with that source size (runProgram and createProgramHost take these); the very object LIMITS when the limits are on
export const runtimeLimits = off => (off ? Object.freeze({ ...LIMITS, sourceBytes: LIMITS_OFF_SOURCE_BYTES }) : LIMITS);
// the browser: the build-time switch. Vite replaces the exact expression import.meta.env.VITE_INTERACT_BLUEPRINT_LIMITS when it builds; in Node and in a Worker import.meta.env is absent, so the read throws and the limits stay on.
export const browserLimitsOff = () => { try { return import.meta.env.VITE_INTERACT_BLUEPRINT_LIMITS === 'off'; } catch { return false; } };
