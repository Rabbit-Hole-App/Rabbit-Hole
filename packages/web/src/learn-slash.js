// The Learn composer's / commands (docs/features/learn-artifact-generation.md).
// Definitions come from the shared contract (agent/slash.js, owned by
// smart-home); this file is the Learn side: which commands the picker offers
// here, and what running one does. Pure apart from the injected post/canvas,
// so it is tested without a browser.
import { explainContext } from './inline-highlight.js';
import { reviewRequired } from './proposal-capabilities.js';
import { LEARN_MENU, MENU_TITLES, commandsFor, descFor, imageGenerationLive, learnRequest, resolveCommand, idOfTyped, toolOf, typedOf, unavailableCommand } from './agent/slash.js';
import { PRIMITIVES, isReady } from '../../control-plane/src/learn-primitives.js';
import { filterSections } from './command-search.js';
import { withPrompt } from './card-prompt.js';
import { isWebUrl } from './canvas-paste.js';
import { briefSubject, isBriefCommand } from './material-brief.js';
import { existingGeneration } from './generation-state.js';
import { mintSourceRef } from './source-refs.js';
import { settingsSnapshot } from './learn-settings.js';
import { motionStyle } from '../../control-plane/src/motion-style.js';

// Offered only when something can satisfy it now: no family (chat or a direct
// action), or a family with a ready or direct primitive. A command typed by
// name still runs and says plainly what is not available yet.
export const available = command => !command.family || command.deterministic || command.family.some(id => isReady(id) || PRIMITIVES[id]?.direct);

// desc: the command's title (the Slash Commands window's list); about: its one-sentence description (the / picker's line).
const row = command => ({ name: command.name, desc: descFor(command, 'learn'), about: command.about });

// The picker's sections for what is typed, or null when it should be closed.
// A bare / shows every available command in the shared sections (LEARN, CREATE, SEARCH: agent/slash.js LEARN_MENU, the same in
// Ctrl+K and the Slash Commands window). A typed prefix searches every available Learn command.
// motionDev: as commandsFor (a development build offers /motion); tests pass it to see that build's list.
export function pickerSections(text, { motionDev, imageGeneration } = {}) {
  const typed = text.match(/^\/([\w-]*)$/)?.[1];
  if (typed === undefined) return null;
  const learn = commandsFor('learn', { motionDev, ...(imageGeneration === undefined ? {} : { imageGeneration }) }).filter(available);
  if (typed) {
    // By what a learner types: /ima lists /image (Image generation), /pho lists /photos, and /gen still finds it by its alias.
    const items = learn.filter(command => [typedOf(command.name), ...(command.aliases || [])].some(word => word.startsWith(typed.toLowerCase()))).map(row);
    return items.length ? [{ title: null, items }] : [];
  }
  const pick = names => names.map(name => learn.find(command => command.name === name)).filter(Boolean).map(row);
  return Object.entries(LEARN_MENU).map(([key, names]) => ({ title: MENU_TITLES[key], items: pick(names) })).filter(section => section.items.length);
}
// Enter on a typed /word (owner spec 2026-10-29 5.3): a command typed in full (its typed name or an alias, exactly) runs at once;
// a partial one accepts the highlighted suggestion, and the next Enter sends. -> true when the line is exactly an offered command.
export const exactCommand = (text, options = {}) => {
  const typed = String(text ?? '').trim().match(/^\/([\w-]+)$/)?.[1]?.toLowerCase();
  return !!typed && commandsFor('learn', options).some(command => typedOf(command.name) === typed || command.aliases?.includes(typed));
};

// The Auto palette's search field (LearnSlash.jsx): the bare / menu matched by name or description, as the
// Slash commands sheet searches (command-search.js); More learning tools' matches show open, under their title.
export const searchSections = query => filterSections(pickerSections('/'), query).map(section => ({ ...section, collapsible: false }));

// One example per command for View > Slash Commands (owner spec 2026-10-29 section 8): its preview shows the same subject
// (slash-sheet.js PREVIEWS). Use example puts the line in the composer to edit; it never sends.
export const EXAMPLES = {
  // The window's saved /interactive answer (id `explain`; slash-sheet.js COOLING_EXAMPLE, run sandbox-ex1-b, asked as "I put a cup of hot coffee in a
  // cold room. Show me how it cools down over time, and let me change the temperature of the room ..."), in one line; /explain (id `explanation`) is the written one.
  explanation: '/explain Why does coffee cool faster at first? Include a small table comparing early and late cooling.',
  explain: '/interactive how a hot coffee cools in a cold room, and let me change the room temperature', practice: '/practice explain it back: why the sky is blue', quiz: "/quiz Newton's second law",
  flashcards: '/flashcards Spanish verbs for travel', goal: '/goal read a balance sheet with confidence',
  code: '/code a function that reverses a linked list', graph: '/graph y = sin(x) and y = cos(x)', diagram: '/diagram an HTTP request from browser to server',
  notebook: '/notebook', 'generate-image': '/image a small red lighthouse on a rock at dusk, flat illustration',
  // The exact request that made the window's real Motion clip (job 8a2015a4, slash-sheet.js MOTION_CLIP).
  motion: '/motion 15s explain me softmax func',
  cad: '/cad a 60 x 40 x 5 mm plate with four 4 mm through holes and a centred 20 x 10 mm pocket, 3 mm deep',
  // The window's first /animation example is the saved scene made from this line (animation3d/pendulum-demo.js); slash-sheet.js ANIMATION_OPTIONS has the others.
  animation: '/animation Let me change the length of a pendulum from 0.5 to 3 metres and see how its period changes, with the period shown as a number.',
  'whiteboard-video': '/whiteboard explain gradient descent with one worked example', '3d': '/3d perspective projection: a camera frustum with a cube inside it and a ray',
  browser: '/browser https://jalammar.github.io/illustrated-transformer/',
  image: '/photos cat', youtube: '/youtube attention in transformers step by step 3blue1brown', arxiv: '/arxiv 1706.03762',
  wikipedia: '/wikipedia https://en.wikipedia.org/wiki/Transformer_(deep_learning_architecture)',
};
// The canvas card each primitive becomes: its + palette sample in
// LearningBlocks' BLOCK_TYPES (the notebook is its own card).
export const CARD_OF = {
  explanation: 'explanation', table: 'table', flashcards: 'flashcards', quiz: 'quiz', challenge: 'challenge', explain_back: 'explainBack',
  code_sample: 'snippet', flow_diagram: 'flow', mermaid_diagram: 'mermaid', walkthrough: 'walkthrough', interactive_graph: 'graph', data_plot: 'plot',
  video_generate: 'videoGenerate', maths_animation: 'mathAnimation', blender_scene: 'scene', animation: 'animation', notebook: 'notebook', whiteboard: 'whiteboard',
  paper: 'paper', image: 'image', video: 'video',
};
// The cards a command or material tool can put on the canvas today. Chat-only commands have none.
// A direct primitive counts only for a command that inserts it without the
// model (the deterministic ones, and /photos' photo search, id `image`): /video, say,
// can only propose a generated clip, never an existing one.
export const cardsFor = name => {
  const command = commandsFor('learn', { internal: true }).find(entry => entry.name === name);
  return (command?.family || []).filter(id => CARD_OF[id] && (isReady(id) || (insertsWithoutModel(name) && PRIMITIVES[id]?.direct))).map(id => ({ primitive: id, card: CARD_OF[id] }));
};
// A command that inserts its card without the model: the deterministic ones, and /photos' photo search (id `image`; Task 11b fix B3: the
// Tutor's cost_tier for such a create_material is none).
export const insertsWithoutModel = name => !!commandsFor('learn', { internal: true }).find(entry => entry.name === name)?.deterministic || name === 'image';

// Whether running this command can end in a paid generation (it always asks first). /motion's action is a paid proposal.
export const mayConfirmPaid = name => name === 'motion' || learnRequest(name).paid.some(isReady);

// Professor Next Steps (contract §2.5): the commands a Tutor hook turn may run as create_material - those that can put a
// card on the canvas now (cardsFor) through the command path alone. Search, navigation and catalog actions need the learner.
// The Tutor's material tools are its own (owner, 2026-10-20): /compare and /walkthrough are no longer typed commands, but the
// Tutor still makes comparison tables and walkthroughs (agent/slash.js MATERIAL_TOOLS).
const MAKES_ALONE = command => !command.action || command.action === 'insert_notebook' || command.action === 'insert_whiteboard';
export const materialCommands = () => commandsFor('learn', { internal: true }).filter(command => available(command) && MAKES_ALONE(command) && cardsFor(command.name).length)
  .map(command => ({ command: command.name, cards: cardsFor(command.name).map(entry => entry.card), paid: mayConfirmPaid(command.name) }));

// Whether a word names a Learn command (the composer's command pill takes only these): never a removed one or a material tool.
export const isLearnCommand = name => commandsFor('learn').some(command => command.name === name);

// Whether runLearnCommand answers this line with { prompt }: a command whose words go on to the chat route, which saves them as the
// turn's user message. Every other line is saved by the Chat itself when it runs (ask.jsx recordCommand), so a typed command is one
// user message either way (UI changes brief 1; bug lane 3aba249a: /motion and /image were recorded by both paths). The commands that
// prompt the chat are /image where the server offers it and every proposal capability (the declaration's flow, reviewRequired), each
// with words: the same two tests runLearnCommand makes. chat-turn-owner.test.mjs holds this to runLearnCommand.
const RUN_ACTIONS = new Set(['cad', 'animation', 'whiteboard-video', 'open_source', 'insert_notebook', 'insert_whiteboard', 'insert_webpage', 'goal']);
// A simple material brief (material-brief.js) is a chat turn too: the brief route saves the line with its brief, so it is never recorded twice.
export const promptsChat = name => (name === 'generate-image' && imageGenerationLive()) || reviewRequired(name) || isBriefCommand(name);
// A /motion that names the Manim style (owner 2026-12-03; control-plane motion-style.js) starts its job here, with no proposal: the Chat records its line.
const manimMotion = (name, args) => name === 'motion' && motionStyle(args).style === 'manim';
// selected: whether the line is about a selected card (a bare brief command then prepares its brief from it).
export function answersInChat(text, { motionDev, selected = false } = {}) {
  const resolved = resolveCommand(text, 'learn', { motionDev });
  if (!resolved?.command || resolved.command.name === 'image') return false;
  if (isBriefCommand(resolved.command.name)) return !!resolved.arg || selected;
  if (promptsChat(resolved.command.name)) return !!resolved.arg && !manimMotion(resolved.command.name, resolved.arg);
  let request;
  try { request = learnRequest(resolved.command.name, { args: resolved.arg }); } catch { return false; }
  return !RUN_ACTIONS.has(request.action) && !request.allowedPrimitives && !!request.prompt;
}

// name is what was TYPED (agent/slash.js typed): /image is the generation, /photos the search.
export const parseSlash = text => {
  const match = text.trim().match(/^\/([\w-]+)(?:\s+([\s\S]*))?$/);
  return match ? { name: match[1].toLowerCase(), args: (match[2] || '').trim() } : null;
};
// The stable command id a typed line names (what a saved message, a draft or the chat route carries), or null.
export const lineCommand = text => { const name = parseSlash(String(text))?.name; return name ? idOfTyped(name) : null; };

// A /command sent while the dock is busy (a Tutor turn, a hole's opening turn) or while another command runs is held,
// not dropped, and runs once that ends if the composer still shows it: a cleared or edited line is a change of mind.
// One line is held; a later Enter holds the newer one.
export const holdsLine = line => !!parseSlash(String(line));
export const releaseLine = (held, input) => (held != null && String(input).trim() === held.trim() ? held : null);
// What a finished command may put on screen. scope is the conversation (the chat thread's restore key, chat-threads.js) the
// command started in: when New chat or another thread has replaced it, the command's card still lands but its notice, draft and
// confirmation do not follow into the new conversation (null).
export const commandUi = (out, { raw, started, current, tracked = false }) => {
  if (started !== current) return null;
  if (out.prompt) return { prompt: out.prompt };
  return { finder: out.finder, keep: out.keep, notice: out.notice || null, proposal: out.proposal ? { ...out.proposal, prompt: raw.trim(), tracked } : null };
};
// Whether the Chat took a command's prompt (LearnSlash onPrompt -> ask.jsx send). send answers false before its first await when it
// refuses (busy), and otherwise runs the whole turn, so a send not settled false at once is taken: Ctrl+K never waits for the answer.
// The race lists send first, so an already-settled send wins over the `true`. -> Promise<boolean>
export const promptTaken = sent => Promise.race([sent, true]).then(out => out !== false);

// The / line a Chat Send runs through LearnSlash (ask.jsx send), or null when the text is a chat turn: a chosen pill sends
// "/command words", and a typed /line runs as typed, replacing the pill. A command's own prompt coming back (prompted:
// LearnSlash onPrompt) is a chat turn, never a line again: its Send can still see the pill it was sent with, and wrapping it
// once more lost the turn (L5, 2026-10-20).
export const commandLine = (raw, { command = null, prompted = false } = {}) => {
  const text = String(raw ?? '').trim();
  if (prompted) return null;
  if (text.startsWith('/')) return text;
  return command ? `/${typedOf(command)} ${text}`.trim() : null;
};

// One or two model calls (learn-artifact.js); a request that never answers ends as an error, not a skeleton
// left waiting (learn-board-request.js waits as long for a board).
const ARTIFACT_TIMEOUT_MS = 120000;
// After the next paint: a slot reserved this tick is only in the canvas once it has rendered (outside a
// browser, at once).
const afterPaint = run => (globalThis.requestAnimationFrame ? requestAnimationFrame(() => requestAnimationFrame(run)) : run());
const NAMES = { explanation: 'an explanation', quiz: 'a quiz', challenge: 'a practice card', explain_back: 'a practice card', flashcards: 'flashcards', table: 'a table', code_sample: 'a code sample', flow_diagram: 'a flow diagram', mermaid_diagram: 'a diagram', walkthrough: 'a walkthrough', interactive_graph: 'a graph', data_plot: 'a plot', animation: 'an interactive explanation' };

// MOT-20b: /motion has no proposal of its own here: every entry point is the Chat's /motion turn (generation-proposal-chat.js).

// The frozen motion_request.context: the card's id, kind, title and at most 4000 characters of its plain text. A card with
// no text has nothing to ground on and sends none.
// ponytail: no selectable card carries a repository source today (code cards are not composer targets), so the web sends no
// sourceRefs; add them from block.source when code cards can be selected.
export const MOTION_SELECTION_TEXT = 4000;
export function motionContext(selection) {
  const text = String(selection?.text ?? '').trim().slice(0, MOTION_SELECTION_TEXT);
  const cardId = String(selection?.id ?? '').slice(0, 200);
  if (!cardId || !text) return null;
  return { selection: { cardId, kind: String(selection.kind || 'Card').slice(0, 200), ...(selection.title ? { title: String(selection.title).slice(0, 300) } : {}), text } };
}

// /photos' card (id `image`): a real photo search the card runs itself once placed, with no model (the inline editor stages the same card).
export const imageSearchBlock = args => ({ type: 'image', mode: 'search', title: args || 'Image', src: '', alt: '', caption: '', prompt: args, autoSearch: !!args });

// One artifact command's generation, with no side effect: the /api/learn/artifact answer ({ result: 'artifact' |
// 'paid_proposal' | 'clarification' | 'unsupported' | ... }). runLearnCommand inserts what comes back; the inline editor
// stages it as a preview (docs/features/inline-ai-editor.md §7). A caller's signal (Cancel) aborts it too.
// image (EXP-T15, /explain only): an uploaded image's media id; the server reads its bytes under this canvas's own
// authorization (learn-image-context.js), never from a browser URL. Its role is a layout reference by default.
// proposal: the signed brief this Generate makes (material-brief.js): the server consumes it once and generates from its own words.
// depth, board (R2): the Depth the learner had selected when they submitted, with the board it was chosen for; taken from the canvas's
// settings now unless the caller names them. Plain values copied into this request, so a later change in the menu never alters it.
// madeBy (Learn sections, CONTRACT.md "Artifact request"): 'learn-section' for a section item, which the server reads only for the larger code sample (DECISIONS O).
export function generateCommand(name, args, { app, selection = null, context = null, image = null, proposal = null, sourceRef = null, post, signal = null, madeBy = null, ...chosen }) {
  const timeout = AbortSignal.timeout(ARTIFACT_TIMEOUT_MS);
  const picked = chosen.depth !== undefined || chosen.board !== undefined ? chosen : settingsSnapshot(app);
  return post('/api/learn/artifact', { app, command: name, args, selection, context, ...(picked?.board ? { board: picked.board } : {}), ...(picked?.board && picked.depth ? { depth: picked.depth } : {}), ...(proposal ? { proposal } : {}), ...(madeBy ? { madeBy } : {}), ...(sourceRef ? { sourceRefId: sourceRef } : {}), ...(image ? { image_context: { id: image }, image_role: 'layout_reference' } : {}) }, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
}

// What a typed /motion says in a build that does not offer it (production): it runs nothing.
export const MOTION_OFF = 'Motion (animated explainer videos) is not available here.';

// Run one typed command. Returns what the composer shows next:
//   { prompt }   send this through the existing Learn ask (Auto commands)
//   { notice }   a one-line result or reason ({ tone, text })
//   { proposal } a paid artifact waiting for Cancel / Generate
//   { finder }   a source search's finder is open: a promise of { added } once it closes (the composer keeps its draft)
// promptUsed: the typed words a made card keeps (card-prompt.js): the line itself, or a Tutor turn's learner words; null for none.
// Deterministic commands never reach the model. A typed command resolves to the entry the picker lists (resolveCommand).
// openSearch({ source, query }): the shared source finder (Release B: B3's opener takes the page's binding); it may return
// a promise of { added } that settles when the finder closes.
// internal: the Tutor's own create_material (runMaterials) may run its material tools; a typed line never can, and a removed
// command says it is unavailable and runs nothing (owner, 2026-10-20).
// attachedImage: the composer's attached image (an uploaded media id), used by /explain when the target carries none.
// section (Learn sections, a section item's line through the composer: learn-section-perform.js): { depth, board, context, madeBy } go on the artifact request as they are, `context` in place of
// the selected card's (explainContext), and the line skips the Chat brief a typed material command prepares (make spec section 0: a section item has no confirmation step).
export async function runLearnCommand(text, { app, target = null, attachedImage = null, canvas, openSearch, post, motionDev, promptUsed = text, internal = false, section = null }) {
  const resolved = resolveCommand(text, 'learn', { motionDev, internal });
  if (!resolved?.command) return { notice: { tone: 'error', text: (resolved && (unavailableCommand(resolved.unsupported) || (resolved.unsupported === 'motion' ? MOTION_OFF : null))) || `${resolved ? `/${resolved.unsupported}` : 'That'} is not a Learn command. Type / to see them.` } };
  const { command: { name, source }, arg: args } = resolved;
  const typed = typedOf(name); // what the learner types for it: id `explain` is typed /interactive, and /explain is the written id `explanation`
  const selection = target?.id ? { kind: 'card', id: target.id, title: String(target.title || '').slice(0, 200) } : null;
  const request = learnRequest(name, { args, selection });
  if (request.action === 'cad') {
    if (!args.trim()) return { notice: { tone: 'question', text: 'What would you like to create? Include dimensions or explain its purpose.' }, keep: '/cad ' };
    if (!canvas.startCad) return { notice: { tone: 'error', text: 'CAD generation is not available on this canvas.' } };
    let started;
    return { proposal: { message: 'Generate this CAD model? Bounded generation includes model and executor work.',
      generate: () => started ||= Promise.resolve().then(() => canvas.startCad(args, { promptUsed })) } };
  }
  // /youtube, /arxiv, /wikipedia: the source finder opens on its source and query (searching at once when there is one);
  // nothing reaches the Tutor or a model, and nothing is added until the learner adds a result. The finder says the rest.
  if (request.action === 'open_source') {
    const finder = Promise.resolve(openSearch({ source, query: args })).then(done => ({ added: !!done?.added }));
    return { notice: null, finder };
  }
  if (request.action === 'insert_notebook') { canvas.insertNotebook(); return { notice: { tone: 'done', text: 'Added a notebook.' } }; }
  if (request.action === 'insert_whiteboard') { canvas.insertBlock({ type: 'whiteboard', title: args || 'Whiteboard', narration: '', snapshot: null }); return { notice: { tone: 'done', text: 'Added a whiteboard.' } }; }
  // /goal: goal management in Progress, the words after it in a new goal's field, unsaved. The same entry as Progress's Set a
  // goal (chat-workspace.jsx goals.open). No model, no save.
  if (request.action === 'goal') return canvas.goal ? (canvas.goal(args), { notice: null }) : { notice: { tone: 'info', text: 'Learning goals are kept on a saved canvas.' } };
  // /browser: the canvas's existing webpage capture (AdaptiveCanvas insertWebpage). No words open its address dialog; a URL is checked
  // by the paste rule (canvas-paste.js isWebUrl) and captured as a webpage card. Anything else is never searched: the line comes back.
  if (request.action === 'insert_webpage') {
    if (!canvas.insertWebpage) return { notice: { tone: 'info', text: 'Webpages cannot be added to this canvas.' } };
    if (!args) { canvas.insertWebpage(); return { notice: null }; }
    if (!isWebUrl(args)) return { notice: { tone: 'error', text: 'Enter a full webpage address starting with https://, for example /browser https://docs.python.org/3/tutorial/' }, keep: `/browser ${args}` };
    const blockId = canvas.insertWebpage(args);
    return blockId ? { notice: { tone: 'done', text: 'Adding the webpage.', blockId } } : { notice: { tone: 'error', text: 'This page could not be added to the canvas.' }, keep: `/browser ${args}` };
  }
  // A proposed capability (its declaration's flow, proposal-capabilities.js; /motion first, MOT-20/UI-15): a chat turn. The chat proposes it on the shared card
  // (generation-proposal-chat.js), the learner refines it in chat, and the card's Generate makes it. Nothing starts here.
  // /image (id `generate-image`), where the server offers it to this person: the line is a chat turn whose plan the server signs (ask.jsx,
  // generate-image.js requestImagePlan). Where it is not offered the command is not listed and resolveCommand never gets here.
  if (name === 'generate-image' && imageGenerationLive()) {
    if (!args) return { notice: { tone: 'question', text: 'What should the image show? Describe it after /image.' }, keep: '/image ' };
    return { prompt: args };
  }
  // /animation (plan 2026-10-30-animation.md section 3; control-plane animation-job.js): like /explain v2, a durable job whose card is
  // placed at once; the server posts its scene plan as the reviewed proposal and nothing is generated before that plan's Generate.
  // A bare /animation asks what to show and keeps the line (no paid blank generation). The selected card's text is its context.
  if (name === 'animation') {
    if (!args.trim()) return { notice: { tone: 'question', text: `${toolOf('animation').placeholder} Add it after /animation.` }, keep: '/animation ' };
    if (!canvas.startAnimation) return { notice: { tone: 'info', text: '3D animations are not available on this canvas.' } };
    const started = await canvas.startAnimation(args.trim(), { context: target?.text ? String(target.text).slice(0, 8000) : null, promptUsed });
    return started && !started.failed ? { notice: { tone: 'done', text: 'Preparing the scene plan. Review it above the chat box.', ...(started.blockId ? { blockId: started.blockId } : {}) } }
      : { notice: { tone: 'error', text: `The 3D animation could not be started${started?.failed ? `: ${started.failed}` : ''}. Try again.` }, keep: `/animation ${args}` };
  }
  // /whiteboard (id whiteboard-video; roadmap rabbit-hole-whiteboard-roadmap-v1.md 5.1): a durable job whose pending card is placed at
  // once; the server posts its plan as the reviewed proposal. A bare /whiteboard asks and keeps the line. The words are owner-approved (1.3).
  // A refusal the server words (whiteboard/client.js WHITEBOARD_REFUSALS, owner-approved by code) is said as it is; anything else, or a
  // canvas with no starter, is the unavailable line.
  if (name === 'whiteboard-video') {
    if (!args.trim()) return { notice: { tone: 'question', text: 'Say what to explain.' }, keep: '/whiteboard ' };
    const started = canvas.startWhiteboard && await canvas.startWhiteboard(args.trim(), { context: target?.text ? String(target.text).slice(0, 8000) : null, promptUsed });
    return started && !started.failed ? { notice: { tone: 'done', text: 'Planning', ...(started.blockId ? { blockId: started.blockId } : {}) } }
      : { notice: { tone: 'error', text: started?.refused || '/whiteboard isn\'t available here.' }, keep: `/whiteboard ${args}` };
  }
  // /motion naming the Manim style (owner 2026-12-03): as /whiteboard, a durable job whose card is placed at once, but with no proposal:
  // the card shows its steps until the video lands. Only the request after the style phrase is sent. Any other /motion is proposed below.
  if (manimMotion(name, args)) {
    const { request: words } = motionStyle(args);
    if (!words) return { notice: { tone: 'question', text: 'What should the video explain? Add a topic after /motion.' }, keep: `/${typed} ${args.trim()} ` };
    const started = canvas.startManim && await canvas.startManim(words, { promptUsed });
    return started && !started.failed ? { notice: { tone: 'done', text: 'Making the explainer video on the canvas.', ...(started.blockId ? { blockId: started.blockId } : {}) } }
      : { notice: { tone: 'error', text: started?.refused || 'The explainer video could not be started. Try again.' }, keep: `/${typed} ${args}` };
  }
  if (reviewRequired(name)) {
    // Missing information is asked for inside the command's own flow, and the line is kept (owner, 2026-10-24: the Tutor never answers it).
    if (!args) return { notice: { tone: 'question', text: 'What should the video explain? Add a topic after /motion.' }, keep: `/${typed} ` };
    return { prompt: args };
  }
  // The simple material briefs (owner spec 2026-10-29 section 6; material-brief.js): an explicit command on a Chat canvas (canvas.briefs)
  // is a chat turn that prepares the command's brief (ask.jsx materialPlan); its card is made only at Generate. With no words and no
  // selected card it asks for the subject and keeps the line. The Tutor's own create_material (internal) makes its card as before.
  if (!internal && !section && canvas.briefs && isBriefCommand(name)) {
    const subject = briefSubject(args, selection);
    if (!subject) return { notice: { tone: 'question', text: `${toolOf(name).placeholder} Add it after /${typedOf(name)}, or select a card first.` }, keep: `/${typedOf(name)} ` };
    return { prompt: args || subject };
  }
  // /photos (id `image`) finds a real picture: the card searches and the learner chooses. It never generates (/image does).
  if (name === 'image') {
    canvas.insertBlock(imageSearchBlock(args));
    return { notice: { tone: 'done', text: args ? `Searching photos for "${args}".` : 'Added an image card; search for a picture.' } };
  }
  if (!request.allowedPrimitives) return request.prompt ? { prompt: request.prompt } : { notice: { tone: 'info', text: `Add what you want after /${typed}.` } };
  // The card's place is held from the moment the command is sent (docs/features/canvas-skeleton-cards.md),
  // sized as the command's first card; anything but a card (a question, a proposal, an error, a request
  // that never answers) gives it up. A skeleton means a card is committed: a command that can end in a paid
  // proposal holds no place until the learner confirms it (generate, below).
  const hold = () => canvas.reserve?.({ label: `Creating /${typed}`, card: cardsFor(name)[0]?.card ?? null, ...((name === 'explain' || name === 'explanation') && target?.beside && target.id ? { beside: target.id, ...(Number.isFinite(target.alignY) ? { besideDy: target.alignY } : {}), ...(target.parentLink ? { arrow: true } : {}) } : (name === 'explain' || name === 'explanation') ? { follow: true } : {}) }); // a card from a card (Ask in a new card, Explore, Ctrl+K) stands beside its source, level with the highlighted line when there is one
  // /explain with an image: the target's own (a region crop or an image card, uploaded) first, else the composer's attached
  // image, as ask.jsx picks one for a question. The words say what to show; an image alone asks. A crop whose upload has not
  // landed is waited for, never dropped.
  const image = name === 'explain' ? (typeof target?.image === 'string' ? target.image : typeof attachedImage === 'string' ? attachedImage : null) : null;
  if (name === 'explain' && !image && target?.preview && String(target.id || '').startsWith('area:')) {
    return { notice: { tone: 'info', text: `The selected area is still being attached. Send /${typed} again in a moment.` }, keep: `/${typed} ${args}`.trimEnd() + ' ' };
  }
  if (image && !args.trim()) return { notice: { tone: 'question', text: 'What should the explanation show? The image is used as a layout reference.' }, keep: `/${typed} ` };
  // /explain v2 (EXP-T20 slice 1): a durable job whose card is placed at once and fills in when the job is ready. Where the
  // server has it off (startExplain answers null) the command runs as it always has. EXP-T15: the selected target's text and
  // the image (a region crop, an image card or the composer's attachment) go with the job; the job API reads the image's
  // bytes on the server under this canvas's authorization, as a layout reference only (explain-job.js explainRoute).
  // A bare /explain about a selected card is the same explicit job (owner spec 2026-10-29 5.2): its subject is that card, never the
  // legacy route because the words are empty; with neither words nor a selection it asks.
  // R3 (source-ref.js): a selected passage (target.sourceDraft: a PDF excerpt card's anchor, a Markdown quote) is minted into a server-held
  // sourceRef first. The job or the card carries its id; a source that changed since the selection stops here, before anything is made.
  let sourceRef = target?.sourceRef || null; // the bulb's passage arrives already minted (source-refs.js heldPassageTarget)
  if (!sourceRef && target?.sourceDraft) {
    try { sourceRef = (await mintSourceRef(post, target.sourceDraft)).id; }
    catch (error) { return { notice: { tone: 'error', text: error.message }, keep: text }; }
  }
  const explainWords = name === 'explain' ? args.trim() || (target?.id && !image ? briefSubject('', selection) : '') : '';
  if (name === 'explain' && !internal && !explainWords) return { notice: { tone: 'question', text: `${toolOf('explain').placeholder} Add it after /${typed}, or select a card first.` }, keep: `/${typed} ` };
  if (name === 'explain' && canvas.startExplain && explainWords) {
    // EXP-T21: the Tutor's chosen tool (internal) is the same job, recorded as its source; no intent call is made for it.
    const started = await canvas.startExplain(explainWords, { context: target?.text ? String(target.text).slice(0, 8000) : null, image, promptUsed, ...(sourceRef ? { sourceRef } : {}), ...(internal ? { source: 'tutor' } : {}) });
    if (started?.blockId && target?.passage) canvas.linkPassage?.(started.blockId, target.passage); // HL-146: a passage of an Explanation card is saved on that card, pink, once the new card exists (passage-link.js)
    if (started) return { notice: { tone: 'done', text: 'Making the explanation on the canvas.', ...(started.blockId ? { blockId: started.blockId } : {}) } };
  }
  const slot = mayConfirmPaid(name) ? null : hold();
  let result;
  const chosen = section ? { ...(section.depth ? { depth: section.depth, board: section.board ?? 'main' } : {}), ...(section.madeBy ? { madeBy: section.madeBy } : {}), ...(section.context !== undefined ? { context: section.context ?? null } : {}) } : {};
  try { result = await generateCommand(name, name === 'explain' ? args || explainWords : args, { app, selection, context: explainContext(target), image, sourceRef, post, ...chosen }); }
  catch (error) { if (error.name === 'TimeoutError') return { notice: { tone: 'error', text: `/${typed} took too long. Try again.` } }; throw error; }
  finally { if (slot && result?.result !== 'artifact') canvas.release?.(slot); }
  // fit: a new written Explanation opens at its full length and the camera frames it (AdaptiveCanvas insertBlock, owner 2026-11-08).
  // The notice names the new card and can take the learner to it. target.parentLink: an Explanation card's Ask in a new card (explanation-host.js) joins the child to its parent.
  // A written /explain says nothing on success (owner 2026-11-08): its card on the canvas and its chip under the line are the answer.
  if (result.result === 'artifact') { const blockId = canvas.insertBlock(withPrompt(result.block, promptUsed), { into: slot, ...(result.block?.type === 'explanation' ? { fit: true } : {}), ...(target?.parentLink && target.id ? { parent: { id: target.id, ...target.parentLink } } : target?.beside && target.id ? { parent: { id: target.id, ...(Number.isFinite(target.alignY) ? { dy: Math.round(target.alignY) } : {}) } } : {}), ...(target?.beside ? { link: false } : {}) }); if (blockId && target?.passage) canvas.linkPassage?.(blockId, target.passage); return { notice: name === 'explanation' ? null : { tone: 'done', text: `Added ${NAMES[result.primitive] || 'the artifact'}.`, ...(blockId ? { blockId } : {}) } }; }
  // Generate inserts the card already confirmed, so it starts once (useConfirmedStart). Confirming commits it:
  // its place is held at once (the camera glides there), and the card - which shows its own progress while the
  // paid job runs - takes that slot as soon as the skeleton has been drawn. Cancel holds nothing.
  // One proposal starts once (a second press, or a second confirmation, is the same one), and a job the canvas already shows -
  // the server would reuse it - is that card, revealed: never a second card for it (existingGeneration).
  if (result.result === 'paid_proposal') { let started = null; return { proposal: { primitive: result.primitive, message: result.message, generate: () => {
    if (started) return started;
    const existing = existingGeneration(canvas.blocks?.(), result.block);
    if (existing) { canvas.focusBlock?.(existing.id); return (started = { reused: existing.id }); }
    const held = hold();
    afterPaint(() => canvas.insertBlock(withPrompt({ ...result.block, confirmedStart: true }, promptUsed), { into: held }));
    return (started = { started: true });
  } } }; }
  if (result.result === 'clarification') return { notice: { tone: 'question', text: result.question }, keep: `/${typed} ` };
  if (result.result === 'unsupported') return { notice: { tone: 'info', text: result.message } };
  // An interactive scene that failed its checks (and its one repair) is no card and never silently text: the line comes back
  // to try again, and a plain explanation is one click away (owner, 2026-10-21). PLAIN_WORDS narrows that line to text.
  if (result.result === 'validation_error' && result.primitive === 'animation') return { keep: `/${typed} ${args}`, notice: { tone: 'error',
    text: 'The interactive explanation could not be made: it failed its checks, so nothing was added. Send the line again to retry.',
    detail: failedCheck(result.error), actions: [{ label: 'Make a plain explanation instead', line: `/${typedOf('explanation')} ${args}` }] } };
  // A diagram whose numbers stayed wrong after the repair and every provider (learn-artifact.js numbersIssue, explanation_bad_numbers) is never shown, dropped or simplified: say so plainly, keep the line, show no numbers.
  if (result.result === 'validation_error' && /explanation_bad_numbers/.test(result.error || '')) return { keep: `/${typed} ${args}`, notice: { tone: 'error', text: "Couldn't make a reliable card. Try again." } };
  // Any other card the model could not make valid, even after its one repair: say so in plain words and keep the validator's
  // words as the detail (a contract violation, with no primitive, keeps its message).
  if (result.result === 'validation_error' && result.primitive) return { keep: `/${typed} ${args}`, notice: { tone: 'error', text: `${NAMES[result.primitive] ? NAMES[result.primitive][0].toUpperCase() + NAMES[result.primitive].slice(1) : 'The card'} could not be made: it failed its checks, so nothing was added. Send the line again to retry.`, detail: failedCheck(result.error) } };
  return { notice: { tone: 'error', text: result.error || 'That could not be made. Try again.' } };
}

// What failed, shown under the notice (owner, 2026-10-21): the validator's words, or the verifier's first finding without its
// numbering (learn-artifact.js sceneVerdict lists "1) ... 2) ...").
const failedCheck = error => (error ? String(error).replace(/^A check of the card found statements that are false: 1\) /, '').split(/ 2\) /)[0].slice(0, 400) : null);
