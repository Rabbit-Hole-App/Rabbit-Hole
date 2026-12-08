// The Manim style's pure rules (design docs/superpowers/specs/2026-12-03-motion-manim-design.md): the model, the length policy, beat timing
// and reading the models' answers. No I/O, so the MVP1 harness (Node) and the /motion job (control-plane manim-job.js, a Worker) share them.
import { parseDuration } from '../../control-plane/src/request-duration.js';

export const MODEL = 'gemini-4-hydrogen';
export const REASONING = 'high';
// The scene (and its repair) at medium reasoning (owner 2026-12-03): the code step was two thirds of a video's wait at high.
export const AUTHOR_REASONING = 'medium';
export const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
// Length (owner 2026-12-03): a stated length is the target, at most 60 s; none stated: about 20 s, 12 to 30 as the idea needs.
export const PAD_S = 0.3, FPS = 30, MIN_S = 5, MAX_S = 60, DEFAULT_S = 20;
// The render failures one Author repair may fix (manim/render.mjs error codes); anything else is not the scene's fault.
export const REPAIRABLE = new Set(['static_check', 'scene_error', 'scene_timeout', 'length_mismatch', 'check_failed']);

// Seconds of a beat: its narration plus the pad, rounded up to whole frames so picture and sound cut on the same frame.
export const beatSeconds = audio => Math.ceil((audio + PAD_S) * FPS - 1e-9) / FPS;
// A beat's length estimated from its words, so the scene is written while the narration is recorded (owner 2026-12-03). 4 words a
// second is the fast end of the measured narrator (3.2 to 4.3 in the MVP1 runs): most beats are spoken longer than estimated, and the
// render gives each beat the longer of the two, so the scene always fits and only a fast-spoken beat gains a short pause.
export const ESTIMATE_WPS = 4;
export const estimateSeconds = (narration, wps = ESTIMATE_WPS) => beatSeconds((String(narration).match(/\S+/g) || []).length / wps);
export const extractPython = text => (String(text).match(/```python\s*\n([\s\S]*?)```/) || String(text).match(/```\s*\n([\s\S]*?)```/))?.[1]?.trim() ?? String(text).trim();
export const parsePlan = text => JSON.parse(String(text).replace(/^```(?:json)?\s*|```\s*$/g, ''));

// The target length and the one line the card shows when a stated length is changed.
export function targetLength(request, override) {
  const asked = override ? { requested_seconds: override } : parseDuration(request);
  if (!asked) return { seconds: DEFAULT_S, stated: false, line: `✓ length: about ${DEFAULT_S} s (none asked; 12 to 30 s as the idea needs)` };
  const seconds = Math.min(MAX_S, Math.max(MIN_S, Math.round(asked.requested_seconds)));
  return { seconds, stated: true, line: seconds === asked.requested_seconds ? `✓ length: about ${seconds} s` : `✓ length: ${seconds} s (asked ${asked.requested_seconds} s; a Manim video is ${MIN_S} to ${MAX_S} s)` };
}
// The narration ran too long: past the 60 s limit, or more than a quarter (and a second) over a stated length, or past 30 s when none was stated.
export const lengthLimit = ({ seconds, stated }) => (stated ? Math.min(MAX_S, seconds * 1.25 + 1) : 30.5);
export const tooLong = (total, target) => total > lengthLimit(target);

// One Gemini chat request (OpenAI-compatible endpoint). max_tokens bounds the call's cost (thinking counts as output).
export const geminiBody = (messages, { json = null, maxTokens, reasoning = REASONING }) => ({ model: MODEL, reasoning_effort: reasoning, max_tokens: maxTokens, messages,
  ...(json ? { response_format: { type: 'json_schema', json_schema: { name: 'plan', schema: json } } } : {}) });
