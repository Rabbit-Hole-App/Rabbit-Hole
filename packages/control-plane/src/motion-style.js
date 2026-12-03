// The /motion router (owner 2026-12-03, design docs/superpowers/specs/2026-12-03-motion-manim-design.md D1, D6): rules only, no model
// call. A request that names the Manim style ("manim", "3blue1brown", "3b1b", optionally followed by "style") goes to the Manim
// pipeline (manim-job.js); any other request keeps the current animated pipeline. The style phrase is removed from the request text.
const STYLE = /\b(?:in\s+(?:a\s+|the\s+)?)?(?:manim|3\s*blue\s*1\s*brown|3b1b)(?:[\s-]+styled?)?\b/gi;

export function motionStyle(text) {
  const request = String(text ?? '').trim();
  if (!request.match(STYLE)) return { style: 'default', request };
  // Only the spaces around the removed phrase are tidied: the learner's own text (a "1 + ... + n") is kept as typed.
  const cut = request.replace(STYLE, '\u0000');
  return { style: 'manim', request: cut.replace(/\s*\u0000+\s*(?=[,.;:!?])/g, '').replace(/\s*\u0000+\s*/g, ' ').trim().replace(/^[,.;:!?]+\s*/, '') };
}
