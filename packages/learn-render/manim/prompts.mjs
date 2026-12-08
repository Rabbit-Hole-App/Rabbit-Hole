// The two model prompts of the Manim style (design docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.1): the planner
// (topic -> beats with one narration line each) and the Author (beats with measured lengths -> one RHMotion scene through rh_kit).
import { lengthLimit } from './plan.mjs';

export const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    theme: { type: 'string', enum: ['light', 'dark'] },
    beats: {
      type: 'array', minItems: 2, maxItems: 10,
      items: { type: 'object', properties: { narration: { type: 'string' }, visual: { type: 'string' } }, required: ['narration', 'visual'] },
    },
  },
  required: ['title', 'theme', 'beats'],
};

// Length (owner 2026-12-03): a length the request states is the target (at most 60 s); otherwise about 20 s, and the planner may go from
// 12 to 30 s as the idea needs. The recorded voice sets the final length.
// Measured on the narrator (ElevenLabs Jessica at speed 1.1): 45 words in 12.8 s (run 1), 47 in 13.2 s (run 2), about 3.5 words per second.
export const WORDS_PER_SECOND = 3.4;
// The words a length may ask for, never more than a slow narrator (3.2 words a second) with the 0.3 s pause of each beat still speaks
// within the limit the job enforces (lengthLimit): 0.88 of the limit at 3.4 a second. Owner 2026-12-08: a 60 s ask got 195 words, ran
// past 60 s once recorded and was rewritten after its voice and scene were paid for.
const wordsFor = (seconds, target) => Math.min(Math.round(seconds * WORDS_PER_SECOND), Math.floor(lengthLimit(target) * 0.88 * WORDS_PER_SECOND));
const beatsFor = s => (s <= 12 ? '2 or 3' : s <= 20 ? '3 to 5' : s <= 30 ? '4 to 6' : s <= 45 ? '6 to 8' : '7 to 10');
const lengthRule = ({ seconds, stated }) => (stated
  ? `The video lasts about ${seconds} seconds: the narration of all beats together is about ${wordsFor(seconds, { seconds, stated })} words. Write ${beatsFor(seconds)} beats.`
  : `No length was asked for. Aim for about 20 seconds (about ${wordsFor(20, { stated })} words of narration, 3 to 5 beats). Go shorter, down to 12 seconds, for a simple idea, and longer, up to 30 seconds (about ${wordsFor(30, { stated })} words, at most 6 beats), only when the idea needs it.`);

export const planPrompt = ({ request, context = null, seconds, stated }) => [
  { role: 'system', content: `You plan a short voiced Manim explainer video in the style of 3Blue1Brown: one clear idea, shown with shapes, formulas, graphs and motion.

${lengthRule({ seconds, stated })}
Each beat is one spoken sentence (the narration) and what the picture does while it is spoken (the visual). Speech runs about ${WORDS_PER_SECOND} words per second.
- Plain spoken English, no formulas read symbol by symbol, no "in this video".
- theme: "light" (cream ground) or "dark" (near-black ground). If the request asks for a dark or a light background (or scene, or mode), use exactly that. Otherwise pick what suits the topic: dark for space, light and optics, night, glowing graphs or a dramatic reveal; light for most maths and everyday ideas.
- Each visual names concrete Manim objects and motions: a formula written or transformed, an axis with a plotted function, bars growing, an arrow moving, a dot tracing a path, highlighted terms. At most a few objects on screen at once; on-screen text is short labels (12 words at most), the narration carries the explanation.
- The visuals build on each other: later beats transform or reuse what earlier beats drew instead of starting over.
- No 3D, no images, no icons, no real people or logos.
Answer with JSON only: {"title": "...", "theme": "light" | "dark", "beats": [{"narration": "...", "visual": "..."}]}.` },
  // context: the canvas material the learner selected (Ctrl+K or a selected card); the video explains it.
  { role: 'user', content: `Request: ${request}${context ? `\n\nThe learner selected this material; the video explains it:\n<<<\n${context}\n>>>` : ''}` },
];

export const KIT_GUIDE = `You write one Manim Community v0.19 scene with the house kit, rh_kit. Exact rules:

FILE
- First line: \`from rh_kit import *\` (it gives you all of Manim, numpy as np, and the kit). You may also \`import math\` or \`import numpy as np\`. No other imports.
- Exactly one class: \`class RHMotion(RHScene):\` with \`def construct(self):\`. You may add helper methods; never define setup, tear_down, render, play, wait, add, remove.

TIMING (the kit enforces it; a mistake fails the render)
- The video has N beats, each with a fixed length in seconds (given below). Write one block per beat, in order, once each:
    with self.beat(0):
        ...
    with self.beat(1):
        ...
- Every self.play and self.wait goes inside a beat block. The animations in a beat must add up to at most that beat's length (sum of run_time values; the default run_time is 1 s). The kit pads the rest with a pause, so leave about 0.3 s of slack. self.time_left() gives the seconds left in the current beat.
- Prefer fewer, meaningful animations. Typical: 2 to 4 plays per beat, run_time 0.6 to 2 s.
- Objects stay on screen across beats until you remove or transform them; clear things that are no longer needed (FadeOut) to keep the picture readable.

LAYOUT (1920x1080; the bottom band is reserved for captions the kit draws: never put anything below row 6)
- A grid of named cells over the picture: columns A-F (left to right), rows 1-6 (top to bottom). Row 1 is the title row.
- self.place(m, "C1") moves m to a cell centre. self.place_in(m, "A2", "C5") fits m inside the rectangle spanning two cells (shrinks it to fit). anchor("D3") is a cell centre point, usable as m.move_to(anchor("D3") + RIGHT * 0.5).
- Relative placement is fine: next_to, arrange, align_to, VGroup(...).arrange(DOWN, buff=0.4).
- Never pass raw coordinates: no move_to([x, y, 0]), no np.array([...]) positions, no shift(...) with a number list. Directions times numbers (UP * 0.5) are fine.
- Keep everything inside the picture: scale big groups with place_in. Do not overlap labels with other objects.

COLOUR (Theme 2 palette only; never hex strings or colour strings). The scene is light (cream ground) or dark (near-black ground), given below; the names are roles that read well on either:
- INK = main text and outlines (the default colour), MUTED = secondary text, BACKGROUND = the ground (use it to "erase" or cut out shapes).
- Fills: BLUE, CORAL, TEAL, OLIVE, LAVENDER, MUSTARD, ROSE, SLATE, ORANGE. Strong weights for lines, curves and highlighted text: BLUE_INK, CORAL_INK, TEAL_INK, OLIVE_INK, LAVENDER_INK, MUSTARD_INK, ROSE_INK, SLATE_INK.
- Text on a coloured fill is DARK. LIGHT and DARK are the palette's white and black on either ground.
- Manim names (RED, GREEN, YELLOW, WHITE, ...) are mapped to palette colours, but prefer the names above.

TEXT
- title("...") for the one title (row 1), label("...", color=...) for short labels, formula(r"...") for LaTeX maths (MathTex). At most 12 words per text. Do not write the narration on screen: the kit already shows it as a caption.
- Use raw strings for LaTeX. Only standard amsmath commands.

FORBIDDEN (the render refuses the file): open, eval, exec, getattr, setattr, globals, __anything__, config, self.camera, self.renderer, file input/output, ThreeDScene, ImageMobject, SVGMobject from files, Code, network.

Answer with the complete Python file in one \`\`\`python block and nothing else.`;

export const authorPrompt = ({ plan, beats }) => [
  { role: 'system', content: KIT_GUIDE },
  { role: 'user', content: `Video: ${plan.title}
Scene: ${plan.theme === 'dark' ? 'dark (near-black ground)' : 'light (cream ground)'}

Beats (each length is fixed):
${beats.map((b, i) => `beat ${i}: ${b.seconds.toFixed(2)} s
  narration (shown as caption, spoken): ${b.caption}
  visual: ${plan.beats[i].visual}`).join('\n')}

Write the scene.` },
];

// The one storyline revision: the narration runs too long, as recorded or, before any voice, as its words would be spoken.
export const shortenPrompt = ({ request, seconds, stated, plan, spoken }) => [
  ...planPrompt({ request, seconds, stated }),
  { role: 'assistant', content: JSON.stringify(plan) },
  { role: 'user', content: `Spoken, this narration lasts about ${spoken.toFixed(1)} seconds; it must fit in about ${seconds} seconds (${wordsFor(seconds, { seconds, stated })} words at most). Shorten the narration (merge or drop beats if needed), keep the idea, the theme and the visuals that still fit. Same JSON shape.` },
];

export const repairPrompt = ({ plan, beats, source, error, detail }) => [
  ...authorPrompt({ plan, beats }),
  { role: 'assistant', content: `\`\`\`python\n${source}\n\`\`\`` },
  { role: 'user', content: `The render failed (${error}):\n${detail}\n\nFix the scene so it renders and follows every rule. Keep what worked. Answer with the complete corrected file in one \`\`\`python block.` },
];
