// The two model prompts of the Manim style (design docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.1): the planner
// (topic -> beats with one narration line each) and the Author (beats with measured lengths -> one RHMotion scene through rh_kit).

export const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    beats: {
      type: 'array', minItems: 2, maxItems: 6,
      items: { type: 'object', properties: { narration: { type: 'string' }, visual: { type: 'string' } }, required: ['narration', 'visual'] },
    },
  },
  required: ['title', 'beats'],
};

export const planPrompt = ({ request, seconds }) => [
  { role: 'system', content: `You plan a short voiced Manim explainer video in the style of 3Blue1Brown: one clear idea, shown with shapes, formulas, graphs and motion on a cream background.

Write ${seconds <= 12 ? '2 or 3' : seconds <= 20 ? '3 or 4' : '4 to 6'} beats. Each beat is one spoken sentence (the narration) and what the picture does while it is spoken (the visual).
- The narration of all beats together is about ${Math.round(seconds * 2.4)} words (the video lasts about ${seconds} seconds; speech is about 2.4 words per second). Plain spoken English, no formulas read symbol by symbol, no "in this video".
- Each visual names concrete Manim objects and motions: a formula written or transformed, an axis with a plotted function, bars growing, an arrow moving, a dot tracing a path, highlighted terms. At most a few objects on screen at once; on-screen text is short labels (12 words at most), the narration carries the explanation.
- The visuals build on each other: later beats transform or reuse what earlier beats drew instead of starting over.
- No 3D, no images, no icons, no real people or logos.
Answer with JSON only: {"title": "...", "beats": [{"narration": "...", "visual": "..."}]}.` },
  { role: 'user', content: `Request: ${request}` },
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

COLOUR (Theme 2 palette only; never hex strings or colour strings)
- INK (text, outlines, default), MUTED (secondary text), GROUND (the background).
- Fills: BLUE, CORAL, TEAL, OLIVE, LAVENDER, MUSTARD, ROSE, SLATE, ORANGE. Darker inks for lines and highlighted text: BLUE_INK, CORAL_INK, TEAL_INK, OLIVE_INK, LAVENDER_INK, MUSTARD_INK, ROSE_INK, SLATE_INK.
- Manim names (RED, GREEN, YELLOW, WHITE, ...) are mapped to palette colours, but prefer the names above. Text on a fill is INK.

TEXT
- title("...") for the one title (row 1), label("...", color=...) for short labels, formula(r"...") for LaTeX maths (MathTex). At most 12 words per text. Do not write the narration on screen: the kit already shows it as a caption.
- Use raw strings for LaTeX. Only standard amsmath commands.

FORBIDDEN (the render refuses the file): open, eval, exec, getattr, setattr, globals, __anything__, config, self.camera, self.renderer, file input/output, ThreeDScene, ImageMobject, SVGMobject from files, Code, network.

Answer with the complete Python file in one \`\`\`python block and nothing else.`;

export const authorPrompt = ({ plan, beats }) => [
  { role: 'system', content: KIT_GUIDE },
  { role: 'user', content: `Video: ${plan.title}

Beats (lengths are measured from the recorded narration and are fixed):
${beats.map((b, i) => `beat ${i}: ${b.seconds.toFixed(2)} s
  narration (shown as caption, spoken): ${b.caption}
  visual: ${plan.beats[i].visual}`).join('\n')}

Write the scene.` },
];

export const repairPrompt = ({ plan, beats, source, error, detail }) => [
  ...authorPrompt({ plan, beats }),
  { role: 'assistant', content: `\`\`\`python\n${source}\n\`\`\`` },
  { role: 'user', content: `The render failed (${error}):\n${detail}\n\nFix the scene so it renders and follows every rule. Keep what worked. Answer with the complete corrected file in one \`\`\`python block.` },
];
