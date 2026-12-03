import {validateToolAction} from './inline-tool-action.js';
import {validateImageAction} from './inline-image-action.js';
import InlineCodeRunPreview from './InlineCodeRunPreview.jsx';
import RegionalImageEdit from './RegionalImageEdit.jsx';
import BackgroundRemovalPreview from './BackgroundRemovalPreview.jsx';
import InlineRepositoryEvidence from './InlineRepositoryEvidence.jsx';
import { MathText } from './MathText.jsx';
import { validateEquationResult } from './inline-equation-result.js';
import { equationTransaction } from './inline-equation-apply.js';
import {selectedSourcePages,sourcePageRequest,validateSourceReadings,stampSourceReadings} from './inline-source-readings.js';
import { validateComputeResult, stampComputation } from './inline-compute-result.js';
import {validateSourceCompute} from './inline-source-compute-result.js';
import {validateImageReplacement,imageReplacementTransaction} from './inline-image-replacement.js';
import { validateExtraction, withExtraction } from './inline-extraction.js';
import { editableImage } from './inline-image-plan.js';
import { notebookEditor } from './notebook-inline-client.js';
import { freezeNativeTools } from './inline-native-plan.js';
import { freezeInlineTools, validateInlinePlan } from './inline-tool-plan.js';
import PaidConfirm from './PaidConfirm.jsx';
import { CadPreview, cadCanMutate } from './CadCard.jsx';
import { cadRunning, cadStage } from './cad-client.js';
import { Md, Code } from './Md.jsx';
import { cardEditSelectionReason } from './inline-card-edit.js';
import { explainEditProblem } from './explain-client.js';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, Check, ChevronDown, CircleHelp, Loader2, RotateCcw, Square, X } from 'lucide-react';
import { CHIP } from './ContextChips.jsx';
import { placeSourced } from './place-sourced.js';
import { cardContext, contextMessage, firstWords, mergeRects, placeBesideWords, scrimPath, settleRects } from './inline-highlight.js';
import { explainedRects, markClear, markSet, useMark } from './inline-highlight-mark.js';
import { markdownDraft } from './source-ref.js';
import { canWrite, fileScope } from './file-source-client.js';
import { composerKey } from './composer-keys.js';
import DepthMenu from './DepthMenu.jsx';
import { useChatWorkspace } from './chat-workspace.jsx';
import { buildContext, buildCreationContext, clippedOf, contextShape, regionSummary, staleness, unionBox } from './inline-ai-context.js';
import { inlineProvenance, cardId, cardTx, describeChange, editTx, explainConnects, explainTx, FACING, freeSpot, noteSize, placeNote, validateEdit, wordDiff } from './inline-ai-apply.js';
import { createInlineSession, routeColumn, stageTimings } from './inline-ai-session.js';
import { layoutDiagram, toCanvasObjects, validateDiagram } from './inline-diagram.js';
import { placeResult, regionStyle } from './inline-placement.js';
import { PROMPT_MAX, routeLabel, selectionSummary, selectionTitle } from './inline-ai-route.js';
import { HANDOFF_REFUSED, ctrlkCommands, deliverLine, filterCommands, pick, pickerQuery, showsPill, submission, switchMode, unsupportedText } from './inline-ai-command.js';
import { descFor, typedOf } from './agent/slash.js';
import CommandPill from './CommandPill.jsx';
import { CommandMark } from './CommandTone.jsx';
import { FILE_EDIT_LOCKED, fileEditLocked } from './file-chat-ref.js';

// The Context button (what this request includes) is hidden for now (owner 2026-11-07): Ctrl+K should later choose its context automatically instead of
// relying on the learner. The popover and its data stay in place; set this back to true to show the button again.
const SHOW_CONTEXT_BUTTON = false;
import { withPrompt } from './card-prompt.js';
import { keyLabel } from './shortcuts.js';

// The inline AI editor (docs/features/inline-ai-editor.md): a compact popover by the frozen selection, with Edit and
// Explain pills, the prompt, a context indicator, the streamed preview and Accept / Reject. Everything it shows before
// Accept lives here and in its overlay - never in the board, its autosave or its undo history. The canvas hands it a
// small adapter (board(), apply(tx), boxes, view) and owns nothing of a request.

// The composer (owner brief 2026-10-13): about 420 px wide, a prompt that grows to 180 px, then scrolls.
const W = 420, GAP = 12, EDGE = 8, PROMPT_H = 180, RESERVE = 300, FRAME_ROOM = 160; // FRAME_ROOM: the window height the camera centres (its first height and a little more; a streamed answer has the rest of RESERVE below)
// The character count shows only near the limit.
const NEAR = Math.round(PROMPT_MAX * 0.9);
const MODES = [['edit', 'Edit selection'], ['explain', 'Explain selection']];
const LABEL = { shape: 'Shape', line: 'Line', text: 'Text', sticky: 'Note', equation: 'Equation', section: 'Divider', card: 'Card', chat: 'Chat', connection: 'Connector' };
// Why each supporting object is in the context, as its line in the details says it.
const RELATION = { connected: 'connected', sibling: 'sibling', diagram: 'same diagram', inferred: 'drawn arrow', group: 'same group', heading: 'heading or section',
  label: 'label', flow: 'text before or after', discussion: 'discussion', mentions: 'shares its terms', annotation: 'earlier note' };
const short = (text, n = 48) => { const one = String(text || '').replace(/\s+/g, ' ').trim(); return one.length > n ? `${one.slice(0, n - 1)}…` : one; };
const busy = status => status === 'routing' || status === 'generating' || status === 'streaming';

// What the target indicator says: the selected words, one object by its words, or how many.
export function targetLabel(target, board) {
  if (target.creation) return 'New content at the insertion point';
  if (target.range) return `“${short(target.range.text, 40)}”`;
  if (target.ids.length > 1) return target.wholeGroup ? `Group · ${target.ids.length} objects` : `${target.ids.length} objects`;
  const id = target.ids[0];
  const entity = [...(board.shapes || []), ...(board.items || []), ...(board.blocks || []), ...(board.links || [])].find(entry => entry.id === id);
  const words = entity && short(entity.text ?? entity.label ?? entity.title ?? '', 32);
  return words ? `“${words}”` : 'Selection';
}
// The A3 split labels: what kind of selection, board and output a request was.
const selectionKind = (target, board) => {
  if (target.range) return 'range';
  if (target.ids.length > 1) return target.groupId ? 'group' : 'mixed';
  const id = target.ids[0];
  const item = (board.items || []).find(entry => entry.id === id);
  if (item) return item.mode === 'code' ? 'code' : 'text';
  const block = (board.blocks || []).find(entry => entry.id === id);
  if (block) return block.type === 'file' && block.kind === 'image' ? 'image' : block.type === 'snippet' ? 'code' : 'card';
  return (board.links || []).some(entry => entry.id === id) ? 'connection' : 'shape';
};

// initialMode: 'edit' | 'explain' from the opener (the selection action bar's Quick Edit); else Edit for selected words,
// Explain for objects.
// Structured cards use the shared Markdown renderer, not serialized storage JSON. Native text edits keep their diff.
export function CardEditPreview({ fields, proposedOnly = false }) {
  const content = (value, code) => code ? <Code lang="text" lines={value.split('\n')} /> : <Md text={value} />;
  return <div data-card-edit-preview className="space-y-3 text-left text-sm">
    {fields.map(field => <section key={field.key} data-card-edit-field={field.key}>
      <p className="mb-1 text-xs font-semibold text-ink-2">{field.label}</p>
      {!proposedOnly && field.before && (field.before !== field.after || field.previousLabel !== field.label) && <details className="mb-1 text-ink-2"><summary className="cursor-pointer text-xs">Previous {field.previousLabel || field.label}</summary>{content(field.before, field.code)}</details>}
      {field.after ? <div data-card-edit-after>{content(field.after, field.code)}</div> : <p className="text-xs text-ink-2">Removed</p>}
    </section>)}
  </div>;
}
export default function InlineAiEditor({ target, canvas, config, view, readOnly = false, opened = null, cold = false, initialMode = null, preset = null, highlight = null, onClose }) {
  const board = canvas.board;
  // Owner 2026-11-09: the highlighted words stay marked while the window is open (the native selection collapses when the prompt field takes the focus): the live Range under a CSS custom
  // highlight (index.css ::highlight(inline-target)), a mark for this request only, never a saved Highlight; it goes when the window closes or the chip is cleared.
  // Sent to Chat as a slash command, the mark stays until the Chat's chip x is pressed (inline-highlight-mark.js); closed without sending, it goes.
  const handedOff = useRef(false);
  const mark = useMark();
  useEffect(() => () => { if (preset) markClear(); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- HL-2: a passage handed over by the Markdown pill is marked only while this window is open
  useEffect(() => {
    if (!highlight?.live) return undefined;
    markSet(highlight);
    return () => { if (!handedOff.current) markClear(); };
  }, [highlight]);
  // The camera frames the words and the window beside them (a card made by a command takes over the camera itself; closed without sending, the camera goes back).
  // Owner 2026-11-09 ("it should just appear in one place"): in a layout effect, before the first paint, the words' rects are moved to where the glide will leave them and the window is placed
  // against those, once (settled); it used to follow the live words, so it stood by their old spot until the glide ended and then snapped.
  // CK-1: the Markdown bulb's passage (a preset with its client rect) is placed and framed exactly like highlighted words: the window beside it, the camera centring the words and the window.
  // It is only a place: the mark, the mode and the hand-off stay as they were (a highlight is the real Range; the bulb's has none).
  const bulbWords = useMemo(() => (!highlight && preset && !preset.command && preset.rect ? { id: preset.cardId || null, text: preset.prompt || '', rects: [preset.rect], live: null, alignY: 0 } : null), [highlight, preset]);
  const words = highlight || bulbWords;
  const [settled, setSettled] = useState(null);
  useLayoutEffect(() => {
    const origin = overlay.current?.getBoundingClientRect();
    if (!words || !origin || !canvas.frameWords) return undefined;
    const rects = words.rects.map(rect => ({ left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height }));
    const span = { left: Math.min(...rects.map(r => r.left)), top: Math.min(...rects.map(r => r.top)), right: Math.max(...rects.map(r => r.left + r.width)), bottom: Math.max(...rects.map(r => r.top + r.height)) };
    const restore = canvas.frameWords(span, { w: W, h: FRAME_ROOM, gap: 10 });
    if (restore?.to) setSettled(settleRects(rects, restore.from, restore.to));
    return () => { if (!handedOff.current) restore?.(); };
  }, [words]); // eslint-disable-line react-hooks/exhaustive-deps
  // The board's Depth (the Chat composer's own setting, one value for both): null on a page with no Chat workspace..
  const depthSettings = useChatWorkspace()?.settings ?? null;
  // A creation (nothing selected) is always Explain: Edit changes a selection, and there is none (creation §1).
  // A file card with no semantic editing path (file-chat-ref.js fileEditLocked) is Explain only: Edit is never offered for it.
  const cadTarget = !target.creation && target.ids?.length === 1 && canvas.board?.().blocks?.find(block => block.id === target.ids[0] && block.type === 'cad' && block.revisionId && !block.locked && cadCanMutate(block,readOnly));
  const [cadPending,setCadPending] = useState(false), [cadError,setCadError] = useState(''), [cadJob,setCadJob] = useState(null);
  const [cadConfirmation,setCadConfirmation] = useState(null);
  const cadSubmitting=useRef(false);
  const cadLive=useRef(true);
  useEffect(()=>()=>{cadLive.current=false;},[]);
  useEffect(()=>{
    if(!cadJob?.id || !cadRunning(cadJob.state))return;
    let live=true,timer;
    const read=async()=>{try{const result=await config.cadRead(cadJob.id);if(!live)return;setCadJob(result.job);if(cadRunning(result.job.state))timer=setTimeout(read,2500);}catch(problem){if(live)setCadError(problem.message);}};
    timer=setTimeout(read,1500);return()=>{live=false;clearTimeout(timer);};
  },[cadJob?.id,cadJob?.state]);
  const cadAccept=async(action)=>{setCadPending(true);setCadError('');try{await config.cadAction(cadJob.id,action,action==='accept'?{expectedRevisionId:cadJob.baseRevisionId}:{});if(cadLive.current)onClose();}catch(problem){if(cadLive.current)setCadError(problem.message);}finally{if(cadLive.current)setCadPending(false);}};
  const notebookTarget=target.notebook&&target.ids?.length===1&&target.notebook.id===target.ids[0];
  const imageTarget = !!config.prepareImage && !readOnly && !target.creation && target.ids?.length===1 && !canvas.locked?.(target.ids[0]) && canvas.board?.().blocks?.find(block=>block.id===target.ids[0]&&editableImage(block));
  // A selected Explanation (EXP-T20 slice 2): Edit revises that card through an /explain v2 edit job where the page offers one
  // (config.explainEdit); a card made before v2 says why it cannot. Without it, Explanations keep the generic refusal.
  const explainTarget = !!config.explainEdit && !readOnly && !target.creation && target.ids?.length === 1 && canvas.board?.().blocks?.find(block => block.id === target.ids[0] && block.type === 'animation');
  const explainEditReason = explainTarget ? explainEditProblem(explainTarget) : null;
  const [explainError, setExplainError] = useState('');
  const [handoffError, setHandoffError] = useState('');
  const cardEditReason = !imageTarget && !notebookTarget && !cadTarget && !target.creation && (explainTarget ? explainEditReason : cardEditSelectionReason(target.ids || [], canvas.board?.() || {}));
  const fileLocked = !imageTarget && !cadTarget && !target.creation && fileEditLocked(target.ids || [], canvas.board?.());
  const [mode, setMode] = useState(target.creation || fileLocked || cardEditReason || highlight ? 'explain' : ['edit', 'explain'].includes(initialMode) ? initialMode : target.range ? 'edit' : 'explain'); // owner 2026-11-09: Ctrl+K over highlighted words in a card is Explain selection (the card's words are read, not edited)
  // preset: { prompt, command? } from an opener that already knows the words (Explain on a highlighted passage: words only, no command, the router picks one).
  // CK-2: a passage (the highlighted words, or the bulb's) is shown as a pill above the box, which starts empty (the learner's own words); a preset with a command keeps its words in the box.
  const passageText = highlight?.text ?? (preset && !preset.command ? preset.prompt || '' : '');
  const [prompt, setPrompt] = useState(preset?.command ? preset?.prompt ?? '' : '');
  // A / command (Release B, contract B4): the one picked or typed, as its registry name; prompt is then its words. /explain
  // is the Explain mode itself and has no pill; it is still sent. The picker opens while the line is a leading /word.
  const [command, setCommand] = useState(preset?.command ?? null);
  const [pickerShut, setPickerShut] = useState(false);
  const [active, setActive] = useState(0);
  const [refused, setRefused] = useState(null);
  const [selectionOnly, setSelectionOnly] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const wordsSubject = !!highlight || !!preset; // the words are the subject: Explain only
  const [built, setPrepared] = useState(null);
  // The popover shows only a context built for the scope on screen. A Selection only change re-renders at once, and the
  // context for the new scope comes a task later, so until then it reads Preparing context, never the old scope's Supporting
  // entries beside the selection-only note (fast-e2e 38625249408 on Linux).
  const prepared = built?.only === selectionOnly ? built : null;
  const [state, setState] = useState({ status: 'idle' });
  const [equationLatex,setEquationLatex]=useState('');
  const [imageRevision,setImageRevision]=useState(null), [imageError,setImageError]=useState('');
  const codeTarget=!readOnly&&!target.creation&&target.ids?.length===1&&!canvas.locked?.(target.ids[0])&&canvas.board?.().items?.find(item=>item.id===target.ids[0]&&item.kind==='text'&&item.mode==='code');
  const [evidenceScopeEnabled,setEvidenceScopeEnabled]=useState(false),[evidenceAction,setEvidenceAction]=useState(null),[toolActionError,setToolActionError]=useState('');
  const evidenceDetails=useRef(null),codeReview=useRef(null),actionLive=useRef(null);
  const [replacementOutput,setReplacementOutput]=useState('');
  const replacementLive=useRef(null);replacementLive.current={output:replacementOutput,mode,readOnly};
  const [sourcePages,setSourcePages]=useState({}),[sourcePlot,setSourcePlot]=useState(false);
  const sourceLive=useRef(null);sourceLive.current={pages:sourcePages,sourcePlot,mode,readOnly,config};
  const pdfTargets=(target.ids||[]).map(id=>board().blocks.find(block=>block.id===id)).filter(block=>block?.fileRef?.family==='pdf');
  actionLive.current={mode,readOnly,repoScope:evidenceScopeEnabled?config.repositoryEvidence?.scope:null,codeAvailable:!!config.prepareCodeRun};
  const [codeRun,setCodeRun]=useState(null),[codeInput,setCodeInput]=useState('null'),[codeRunError,setCodeRunError]=useState('');
  const codeLive=useRef(null);codeLive.current={config,readOnly,codeTarget,codeInput};
  const openCodeRun=async()=>{try{
    const item=structuredClone(codeTarget),input=JSON.parse(codeInput);
    if(item.lang!=='javascript')throw Error('Only explicitly selected JavaScript is supported.');
    const current=()=>{const live=codeLive.current,at=live.config.imageScope?.(),now=board().items.find(value=>value.id===item.id);return{ownerKey:live.config.backgroundOwnerKey,scope:at?{app:at.app,board:at.board,sourceId:item.id}:null,language:now?.lang,code:now?.text,input:JSON.parse(live.codeInput),readOnly:live.readOnly||live.codeTarget?.id!==item.id||canvas.locked?.(item.id)||now?.mode!=='code'};};
    const prepared=await config.prepareCodeRun({item,input,current});await prepared.client.validateCurrent();if(!cadLive.current)return;setCodeRun(prepared);setCodeRunError('');
  }catch(e){setCodeRunError(e.message);}};
  const [removal,setRemoval]=useState(null),[removalError,setRemovalError]=useState('');
  const openRemoval=(regional=false,initialPrompt='')=>{
    if(!imageTarget||!config.prepareBackground)return;
    try{
      const original=structuredClone(imageTarget);
      const current=()=>({block:board().blocks.find(block=>block.id===original.id),scope:imageAccess.current.config.imageScope?.(),ownerKey:imageAccess.current.config.backgroundOwnerKey,readOnly:imageAccess.current.readOnly,locked:!imageAccess.current.imageTarget||canvas.locked?.(original.id)});
      setRemoval(regional?{...config.prepareRegional({block:original,current,initialPrompt}),regional:true}:config.prepareBackground({block:original,current}));setRemovalError('');
    }catch(error){setRemovalError(error.message);}
  };
  const applyRemoval=change=>{
    const current=board().blocks.find(block=>block.id===change.before.id);
    if(!cadLive.current||imageAccess.current.readOnly||!imageAccess.current.imageTarget||canvas.locked?.(change.before.id)||JSON.stringify(current)!==JSON.stringify(change.before))return{ok:false,error:'The image or its permissions changed.'};
    const requestId=crypto.randomUUID(),tx={...editTx({requestId,changes:[{id:change.before.id,list:'blocks',field:'imageRevision',before:change.before,after:change.after}]}),retainedSources:change.retainedSource?[change.retainedSource]:[]};
    if(!canvas.apply(tx,requestId))return{ok:false,error:'The image revision could not be applied.'};
    removal?.clear();onClose(true);return{ok:true};
  };
  const imageAccess=useRef(null);imageAccess.current={readOnly,imageTarget,config};
  useEffect(()=>{
    const preview=state.preview,descriptor=preview?.imageTransform;
    setImageRevision(null);setImageError('');
    if(!descriptor)return;
    let live=true,revision;const controller=new AbortController();
    if(!config.prepareImage){setImageError('Image editing is unavailable in this canvas.');return;}
    const original=preview.frozen.toolSnapshot.objects[descriptor.id];
    const current=()=>({block:board().blocks.find(block=>block.id===descriptor.id),scope:imageAccess.current.config.imageScope?.(),readOnly:imageAccess.current.readOnly,locked:!imageAccess.current.imageTarget||canvas.locked?.(descriptor.id)});
    config.prepareImage({block:original,scope:config.imageScope?.(),operation:descriptor.operation,signal:controller.signal,current}).then(value=>{revision=value;if(live)setImageRevision({requestId:preview.requestId,value});else value.dispose();},error=>{if(live)setImageError(error.message||'The image could not be prepared.');});
    return()=>{live=false;controller.abort();revision?.dispose();};
  },[state.preview?.requestId]);
  useEffect(()=>{if(state.preview?.kind==='equation')setEquationLatex(state.preview.latex);},[state.preview?.requestId,state.preview?.latex]);
  // A7: each candidate's placement, by request id - computed once, before its ghost shows, and the one Accept applies.
  const [placements, setPlacements] = useState({});
  const [moved, setMoved] = useState(null); // the request whose spot was taken: its new place is shown, Accept again
  const box = useRef(null), field = useRef(null);
  const openMs = useRef(null);
  const rows = useRef([]);
  // One session per opened editor: its requests, their late results and their metrics end with it.
  // A routed command Ctrl+K does not make itself runs through this render's typed door (runTyped, below), never the first render's.
  const typedLive = useRef(null);
  const session = useMemo(() => createInlineSession({
    transport: config.transport, boardKey: canvas.boardKey, enabled: config.enabled, propose: config.propose, handover: (name, args) => typedLive.current(name, args),
    flushMs: config.flushMs ?? 50,
    validate: (result, plan, request) => validateResult(result, request.frozen),
    onChange: setState,
    onMetrics: entry => {
      const split = { selection: selectionKind(target, board()), board: canvas.objectCount() > 200 ? 'large' : 'small', output: entry.capability === 'edit' ? 'edit' : entry.capability === 'note' ? 'text' : entry.capability === 'shapes' ? 'diagram' : ['motion', 'animate', 'video', '3d'].includes(entry.capability) ? 'media' : 'card' };
      const first = !rows.current.length || rows.current[0].request_id === entry.requestId;
      rows.current = rows.current.filter(row => row.request_id !== entry.requestId);
      rows.current.push({
        request_id: entry.requestId, route: routeColumn(entry),
        capability: entry.capability || null, outcome: entry.outcome || 'closed', streaming: !!entry.streaming, mocked: !!config.mocked,
        metrics: { stages: { ...(first && openMs.current != null ? { open: openMs.current } : {}), ...(entry.prep ? { prep: entry.prep.ms } : {}), ...Object.fromEntries(Object.entries(stageTimings(entry)).filter(([, value]) => value != null)) },
          counts: { ...entry.counts, ...(entry.context ? { objects: entry.context.objects, chars: entry.context.chars, omitted: entry.context.omitted } : {}), ...(entry.tokens ? { inputTokens: entry.tokens.input, outputTokens: entry.tokens.output } : {}) },
          prepCache: entry.prep?.cacheHit ? 'hit' : 'miss', open: cold ? 'cold' : 'repeat', ...split },
      });
      canvas.telemetry?.(rows.current);
    },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // A result checked against the board as it is now (inline-ai-apply.js): the preview it becomes, or why not.
  function validateResult(result, frozen) {
    if(result.kind==='image_replacement')return validateImageReplacement(result,frozen,board(),{mode:actionLive.current.mode,readOnly:actionLive.current.readOnly,locked:canvas.locked?.(result.targetId)});
    if(result.kind==='source_compute')return validateSourceCompute(result,frozen,board(),{mode:actionLive.current.mode,readOnly:actionLive.current.readOnly,locked:Array.isArray(result.targetIds)&&result.targetIds.some(id=>canvas.locked?.(id))});
    let sourceReadings;
    if(frozen.sourceRanges?.length||Object.hasOwn(result,'sourceReadings')){
      if(!['note','card'].includes(result.kind))return{ok:false,errors:['Selected PDF pages currently support notes and comparison cards only.']};
      const checked=validateSourceReadings(result.sourceReadings,frozen.sourceRanges);if(!checked.ok)return{ok:false,errors:[checked.error]};sourceReadings=checked.readings;
    }
    if(result.kind==='compute')return validateComputeResult(result,frozen,board(),{...actionLive.current,locked:Array.isArray(result.targetIds)&&result.targetIds.some(id=>canvas.locked?.(id))});
    if(result.kind==='tool_action')return validateToolAction(result,frozen,board(),{...actionLive.current,locked:Array.isArray(result.targetIds)&&result.targetIds.some(id=>canvas.locked?.(id))});
    if(result.kind==='image_action')return validateImageAction(result,frozen,board(),{readOnly,locked:canvas.locked?.(result.targetId)});
    let extraction;
    if(Object.hasOwn(result,'extraction')){
      if(!['equation','diagram','card','proposal'].includes(result.kind)||!frozen.extractionScope||frozen.equationItem)return{ok:false,errors:['Image interpretation is not available for this result or canvas yet.']};
      const checked=validateExtraction(result.extraction,{block:frozen.extractionImage,ids:frozen.ids});
      if(!checked.ok)return{ok:false,errors:[checked.error]};
      extraction=checked.extraction;
    }
    if(result.kind==='equation'){const {kind,extraction:receipt,...input}=result,checked=validateEquationResult(input);return checked.ok&&checked.result.kind==='equation'?{ok:true,preview:{...checked.result,...(extraction?{extraction}:{})}}:{ok:false,errors:[checked.error||'Invalid equation.']};}
    if (result.kind === 'note') return { ok: true, preview: { text: result.text,...(sourceReadings?{sourceReadings}:{}) } };
    if(result.kind==='annotations'){
      const checked=validateInlinePlan(result.plan,frozen.toolSnapshot,board(),canvas.layout(),{mode:'explain',requestId:frozen.requestId,readOnly});
      return checked.ok?{ok:true,preview:{summary:result.summary,changes:checked.changes.map(describeChange),additions:checked.additions,removals:checked.removals,limitations:checked.limitations,raw:result}}:checked;
    }
    if (result.kind === 'edit') {
      const checked = validateEdit(result, frozen, {...board(),boxes:canvas.layout()});
      return checked.ok ? { ok: true, preview: { summary: result.summary, changes: checked.changes.map(describeChange), additions:checked.additions||[],removals:checked.removals||[],limitations:checked.limitations||[],imageTransform:checked.imageTransform, raw: result } } : checked;
    }
    // A native diagram: checked again here (a schema is a request, not a guarantee); laid out and placed once, below.
    if (result.kind === 'diagram') { const checked = validateDiagram(result.spec); return checked.ok ? { ok: true, preview: { spec: checked.spec, ...(extraction?{extraction}:{}) } } : { ok: false, errors: checked.errors.slice(0, 1) }; }
    if (result.kind === 'card' || result.kind === 'proposal') return { ok: true, preview: { ...(extraction?{extraction}:{}),...(sourceReadings?{sourceReadings}:{}), block: result.block, primitive: result.primitive, message: result.message, describe: canvas.describe(result.block) } };
    return { ok: false, errors: ['That result is not something the canvas can show.'] };
  }

  // A1: context prepared while the learner writes - local work only, scheduled off the input path; refreshed at submit.
  // request: the learner's words, at submit - what the context is chosen for, with the selection (owner 2026-10-13).
  const prepare = (only = selectionOnly, request = '', intent = mode, notebookScope=target.notebook) => {
    const started = performance.now(), misses = canvas.cache.stats.misses;
    const live = { ...board(), boxes: canvas.layout() };
    // A creation reads the region around its anchor; its look (style) travels apart from its subject (creation §4).
    const context = target.creation
      ? buildCreationContext(live, target.anchor, { cache: canvas.cache, boardKey: canvas.boardKey, describeCard: canvas.describe, request, extras: { ...(config.extras?.() || {}), ...(highlight ? { highlightedCard: highlightedCardMessage() } : {}) }, style: regionStyle(live, target.anchor) })
      : buildContext(live, target, { cache: canvas.cache, boardKey: canvas.boardKey, describeCard: canvas.describe, selectionOnly: only, request, extras: config.extras?.() || {} });
    if(!target.creation&&!target.range){const native=freezeNativeTools(live,target.ids,live.boxes);if(native)context.nativeTools=native;}
    if(!target.creation&&!target.range){const tools=freezeInlineTools(live,target.ids,live.boxes,{mode:intent,notebook:notebookScope?Object.fromEntries(['id','notebookId','path','revision','cellIds'].map(key=>[key,notebookScope[key]])):null});if(tools)context.toolSnapshot=tools;}
    if(evidenceScopeEnabled&&config.repositoryEvidence?.scope)context.repoScope=structuredClone(config.repositoryEvidence.scope);
    else delete context.repoScope;
    delete context.sourceRanges;delete context.sourceBoard;delete context.sourceComputation;delete context.imageReplacement;
    if(intent==='edit'&&imageTarget&&replacementLive.current.output){context.imageReplacement={targetId:imageTarget.id,output:replacementLive.current.output};context.prints={...context.prints,context:JSON.stringify([context.prints.context,context.imageReplacement])};}
    if(intent==='explain'&&config.verifySourceReadings){try{const ranges=sourcePageRequest(live.blocks,target.ids,sourceLive.current.pages,sourceLive.current.sourcePlot);if(ranges.length){context.sourceRanges=ranges;context.sourceBoard=config.imageScope?.()?.board;if(sourceLive.current.sourcePlot)context.sourceComputation={type:'table_plot'};context.prints={...context.prints,context:JSON.stringify([context.prints.context,context.sourceRanges,context.sourceBoard,context.sourceComputation])};}}catch(error){return{context,error:error.message,ms:0,cacheHit:false,only};}}
    return { context, ms: Math.round((performance.now() - started) * 10) / 10, cacheHit: canvas.cache.stats.misses === misses, only };
  };
  // config.prepareOnOpen false is the A3 baseline (context built only at Send), for the benchmark's comparison.
  useEffect(() => {
    if (config.prepareOnOpen === false) { canvas.cache.reset(); return undefined; }
    const timer = setTimeout(() => { const made = prepare(); setPrepared(made); }, 0);
    return () => clearTimeout(timer);
  }, [selectionOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  // The prompt grows with its words up to PROMPT_H, then scrolls inside.
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, PROMPT_H)}px`;
  }, [prompt]);
  useLayoutEffect(() => {
    field.current?.focus({ preventScroll: true });
    if (opened != null) openMs.current = Math.round((performance.now() - opened) * 10) / 10;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => session.dispose('closed'), [session]);
  // A window or visual-viewport resize (a phone's keyboard opening) re-places the popover inside what is left.
  const [, setViewport] = useState(0);
  useEffect(() => {
    const moved = () => { setSettled(null); setViewport(n => n + 1); };
    window.addEventListener('resize', moved);
    window.visualViewport?.addEventListener('resize', moved);
    return () => { window.removeEventListener('resize', moved); window.visualViewport?.removeEventListener('resize', moved); };
  }, []);
  // The popover's wheel and pointer stay its own: the canvas below never pans, zooms or selects through it.
  useEffect(() => {
    const node = box.current;
    if (!node) return undefined;
    const stop = event => event.stopPropagation();
    node.addEventListener('wheel', stop);
    return () => node.removeEventListener('wheel', stop);
  }, []);

  // The subject of a request over highlighted words: the WHOLE card (id, type, title, prose, every diagram's saved spec, picture prompts, questions, terms) with the highlighted words flagged, as one
  // message the model reads; beside + alignY place a new card next to the source, level with the highlighted line (owner 2026-11-09).
  const highlightedCardMessage = () => { const source = (board()?.blocks || []).find(block => block.id === highlight.id); return source ? contextMessage(cardContext(source, highlight.text)) : ''; };
  const highlightSelection = () => {
    const source = (board()?.blocks || []).find(block => block.id === highlight.id);
    const card = source ? cardContext(source, highlight.text) : null;
    // HL-1: over words of a Markdown file card the request carries the draft its source reference is minted from (learn-slash.js mints it before /explain makes anything and stops, with a line to fix, if the file changed),
    // so the card that comes back opens the passage and the passage shows the pink mark; any other card has no draft.
    const sourceDraft = source && highlight.quote ? markdownDraft({ block: source, quote: highlight.quote, app: canWrite() ? fileScope()?.app : null }) : null;
    return { id: highlight.id, kind: 'card', title: card?.title || '', text: card ? contextMessage(card) : highlight.text.slice(0, 8000), ...(card ? { card } : {}), ...(sourceDraft ? { sourceDraft } : {}), ...(highlight.passage ? { passage: { cardId: highlight.id, ...highlight.passage } } : {}), ...(source ? { beside: true, alignY: highlight.alignY } : {}) };
  };
  const submit = (text, how = mode) => {
    if (readOnly || busy(state.status)) return;
    session.submit({
      mode: how, prompt: text,
      prepare: () => {
        const build=scope=>{
        // An open text editor's words are saved first, so what the model reads and the fingerprint Accept checks come
        // from the same saved text - never from words captured when the editor opened.
        canvas.flushEdits?.();
        const made = prepare(selectionOnly, text, how,scope);
        setPrepared(made);
        // The request the check decides and generation gets: the selection's ids or its exact words, and the context.
        const request = target.creation ? { kind: 'creation', anchor: { x: target.anchor.x, y: target.anchor.y }, region: regionSummary(made.context), context: made.context }
          : target.range ? { kind: 'selection', textRange: { id: target.range.id, from: target.range.from, to: target.range.to }, context: made.context }
          : { kind: 'selection', targetIds: target.ids, context: made.context };
        return { error: made.error || (how === 'edit' ? (notebookTarget?(!made.context.toolSnapshot?'The selected notebook exceeds the complete-cell context budget.':null):imageTarget?(!made.context.toolSnapshot?'Image tools are unavailable for this selection.':null):cardEditSelectionReason(target.ids || [], board())) || (clippedOf(made.context).length && !target.range ? 'The selection exceeds the complete-content edit budget. Select less content before editing.' : null) : null), request, context: made.context, frozen: { ...target, actionMode:how,imageReplacement:structuredClone(made.context.imageReplacement||null),replacementBounds:made.context.imageReplacement?structuredClone(canvas.boxOf(target.ids[0])):null,sourceComputation:structuredClone(made.context.sourceComputation||null),sourceRanges:structuredClone(made.context.sourceRanges||[]),sourceScope:structuredClone(config.imageScope?.()||null),sourceBlocks:Object.fromEntries((made.context.sourceRanges||[]).map(entry=>[entry.targetId,structuredClone(board().blocks.find(block=>block.id===entry.targetId))])),repoScope:structuredClone(made.context.repoScope||null), ...(how==='edit'&&target.ids?.length===1&&board().items?.find(item=>item.id===target.ids[0]&&item.kind==='equation')?{equationItem:structuredClone(board().items.find(item=>item.id===target.ids[0]))}:{}), extractionImage:(how==='explain'||made.context.imageReplacement)&&made.context.image?.id?structuredClone(board().blocks.find(block=>block.id===made.context.image.id)):null, extractionScope:(how==='explain'||made.context.imageReplacement)?structuredClone(config.imageScope?.()||null):null, nativeTools:made.context.nativeTools, toolSnapshot:made.context.toolSnapshot, prints: made.context.prints, clipped: clippedOf(made.context), words: text }, summary: selectionSummary(made.context), prints: made.context.prints, selectionOnly, shape: contextShape(made.context), prepMs: prepared?.ms ?? made.ms, cacheHit: made.cacheHit };
      };
        if(notebookTarget)return notebookEditor(target.ids[0]).capture().then(scope=>{if(JSON.stringify(scope.cellIds)!==JSON.stringify(target.notebook.cellIds))throw new Error('The selected cells changed. Close this preview and select the cells again.');canvas.syncNotebook(scope);return build(scope);});
        return build(null);
      },
    });
  };
  // The / commands (inline-ai-command.js): the registry's Ctrl+K list for this canvas, filtered as the line is typed.
  const offered = useMemo(() => ctrlkCommands({ sources: !!config.openSearch, motionDev: true }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const query = command || readOnly ? null : pickerQuery(prompt);
  const pickerOpen = query !== null && !pickerShut;
  const matches = pickerOpen ? filterCommands(offered, query) : [];
  const focusField = () => field.current?.focus({ preventScroll: true });
  const typing = value => { setCadConfirmation(null); setPrompt(value); setActive(0); setRefused(null); setHandoffError(''); if (pickerQuery(value) === null) setPickerShut(false); };
  // Picked: the command and its mode (a generation command selects Explain); the line is then its words.
  const choose = entry => { const next = pick({ mode, text: '' }, entry); setMode(next.mode); setCommand(next.command); setPrompt(next.text); setRefused(null); focusField(); };
  const changeMode = value => { const next = switchMode({ command, text: prompt }, value); setMode(next.mode); setCommand(next.command); };
  // A source search opens the shared finder with its query: no model, nothing sent. config.openSearch has the shape of B3's
  // openSourceFinder({ source, query, origin }) -> Promise<{ added }> (the page binds the one opener Chat uses), settling
  // when the finder closes: the draft, the selection and the context stay until then; an add clears the line; either way
  // focus comes back here.
  const openFinder = ({ source, query: words }) => Promise.resolve(config.openSearch({ source, query: words, origin: { returnFocus: focusField } })).then(out => {
    if (out?.added) { setCommand(null); setPrompt(''); }
    focusField();
  });
  // One Send: a typed command resolves through the registry exactly as a picked one, so both submit the same request.
  // CK-6: a line goes through deliverLine; an error it throws (not a refusal) is shown, never thrown out of Send.
  const refusal = useRef('');
  const deliver = async (line, about) => { refusal.current = ''; try { return await deliverLine(config, line, about); } catch (problem) { refusal.current = problem?.message || ''; return false; } };
  // A typed or picked command, as submission resolved it (owner 2026-12-03: also a command the router chose that Ctrl+K does not make itself).
  const runTyped = async out => {
    // A source search where no finder can open (an embed without one) is said like any command Ctrl+K lacks here.
    if (out.unsupported || (out.source && !config.openSearch)) { setRefused(out.unsupported || out.source.source); return; }
    if (out.source) { openFinder(out.source); return; }
    // An explicit command (owner spec 2026-10-29 4.2): handed to Chat's dispatcher as its typed line, about THIS selection as it is
    // now (its first id and every object's words), and Ctrl+K closes. Chat asks, prepares the brief or acts, and the result lands on
    // this canvas through Chat's own output path. Nothing is generated here. Not taken (Chat busy or not open in time): the line stays.
    if (!config.handoff) { setRefused(typedOf(out.handoff.command)); return; }
    const objects = target.creation ? [] : (prepare(selectionOnly, out.handoff.line).context?.target?.objects || []);
    const words = objects.map(entry => String(entry.range?.text ?? entry.text ?? '').trim()).filter(Boolean).join('\n').slice(0, 8000);
    const title = selectionTitle({ target: { objects } }, board()?.blocks || []).slice(0, 100) || null;
    // Owner 2026-11-09: /explain from Ctrl+K carries the question, the highlighted words AND the card they are in (its title and text), and the new card stands beside the source level with the
    // highlighted line (beside + alignY, learn-slash.js hold -> canvas.reserve).
    const selection = highlight ? highlightSelection() : target.ids?.length ? { id: target.ids[0], kind: objects.length === 1 ? [objects[0].type, objects[0].kind].filter(Boolean).join(':') : 'Selection', title, text: words } : null;
    setHandoffError('');
    if (await deliver(out.handoff.line, { selection, concept: title })) { handedOff.current = true; onClose(); return; }
    setHandoffError(refusal.current || HANDOFF_REFUSED);
  };
  typedLive.current = (name, words) => runTyped(submission({ mode: 'explain', command: name, text: words }));
  const send = async () => {
    if(readOnly || cadPending || cadJob)return;
    if (mode === 'edit' && fileLocked) { setRefused(FILE_EDIT_LOCKED); return; }
    const out = submission({ mode, command, text: prompt });
    if (out.unsupported || out.source || out.handoff) { await runTyped(out); return; }
    // Over highlighted words or the bulb's passage (owner 2026-11-09, CK-3 decision 2026-11-14): Explain selection never asks the router; Enter, empty or with words, runs /explain about the passage
    // (the minted passage ref rides learnSlash.run's heldPassageTarget). Only a / command typed or picked takes another command.
    const overPassage = !!(highlight || (preset && !preset.command)) && !out.handoff && out.mode !== 'edit' && !!passageText;
    const asked = String(prompt).trim() || passageText; // CK-2: an empty box over a passage explains the passage itself
    // CK-3: Explain selection over a passage makes its card directly: the /explain path (skeleton, then the card beside the passage, the camera on it), no preview, no Accept or Reject.
    // preview; a canvas with no Chat to hand to falls back to the inline card, which is accepted by itself (below).
    if (overPassage && config.handoff) {
      setHandoffError('');
      if (await deliver(`/${typedOf('explanation')} ${asked}`, // typed /explain is the id `explanation`, the written card; typedOf('explain') is /interactive, the interactive job
         { selection: highlight ? highlightSelection() : null })) { handedOff.current = true; onClose(); return; }
      setHandoffError(refusal.current || HANDOFF_REFUSED);
      return;
    }
    if (out.mode !== mode) setMode(out.mode);
    if(out.mode==='edit' && cadTarget) {
      if(!out.text.trim()){setCadError('What would you like to create or change?');return;}
      setCadError('');
      if(!config.cad){setCadError('CAD generation is not available on this canvas.');return;}
      const made=prepare(selectionOnly,out.text);
      setCadConfirmation({text:out.text, editing:!!(out.mode==='edit' && cadTarget), options:{context:made.context,...(out.mode==='edit' && cadTarget ? {cardId:cadTarget.id,baseRevisionId:cadTarget.revisionId} : {})}});
      return;
    }
    if (out.mode === 'edit' && explainTarget && !explainEditReason) {
      if (!out.text.trim()) { setExplainError('What would you like to change?'); return; }
      setExplainError('');
      try { await config.explainEdit(explainTarget, out.text.trim()); onClose(); }
      catch (problem) { setExplainError(problem.message); }
      return;
    }
    submit(out.prompt, out.mode);
  };
  const generateCad = async () => {
    if(!cadConfirmation || cadSubmitting.current || readOnly)return;
    const request=cadConfirmation;cadSubmitting.current=true;setCadConfirmation(null);setCadPending(true);setCadError('');
    try {
      const result=await config.cad(request.text,request.options);
      if(cadLive.current){if(request.editing)setCadJob(result.job);else onClose();}
    } catch(problem){if(cadLive.current)setCadError(problem.message);}
    finally{cadSubmitting.current=false;if(cadLive.current)setCadPending(false);}
  };
  // What Send would send, for the limit and the Send button.
  const outgoing = command ? `/${typedOf(command)}${prompt.trim() ? ` ${prompt.trim()}` : ''}` : prompt;
  // A connector has no box of its own: it stands at the midpoint between the two objects it joins.
  const boxOfTarget = id => {
    const own = canvas.boxOf(id);
    if (own) return own;
    const link = (board().links || []).find(entry => entry.id === id);
    const a = link && canvas.boxOf(link.from), b = link && canvas.boxOf(link.to);
    return a && b ? { x: (a.x + a.w / 2 + b.x + b.w / 2) / 2 - 1, y: (a.y + a.h / 2 + b.y + b.h / 2) / 2 - 1, w: 2, h: 2 } : null;
  };
  // A note's room while it streams: the prompt's longest note (400 characters), so streamed words never move it (A7).
  const reserved = () => noteSize('word '.repeat(80), canvas.measureNote);
  // One placement: the one placer (placeNote) over every kind of object on the board, beside the target; the camera
  // pans to it when the only free spot is off-screen.
  // A creation's composer stands at its anchor, where the result wants to go: there the composer, with all the room it may
  // grow into, is in the way too, so the result never lands under it where its ghost could not be seen. A selection's
  // composer is placed clear of the selection already, and the result goes beside the selection.
  const obstaclesNow = ids => [...canvas.obstacles(ids), ...canvas.placementChrome(), ...(target.creation ? [{ x: (place.left - view.x) / view.z, y: (place.top - view.y) / view.z, w: place.width / view.z, h: height / view.z }] : [])];
  // The highlighted passage this request is about: its card and the passage line's offset from the card's top (the card's own box is the source); null for anything else.
  const passage = highlight && target.ids?.length === 1 && highlight.id === target.ids[0] && Number.isFinite(highlight.alignY) ? { id: highlight.id, dy: Math.round(highlight.alignY) } : null;
  const childrenOf = id => (board().blocks || []).filter(block => block.parentCard?.id === id && canvas.boxOf(block.id)).map(block => { const box = canvas.boxOf(block.id); return { box, anchorY: box.y + box.h / 2 }; });
  const placeFor = (size, forCard = null) => {
    // A creation: the whole result near the anchor (inline-placement.js placeResult), never beside a selection it lacks.
    if (target.creation) {
      const spot = placeResult({ x: 0, y: 0, ...size }, target.anchor, obstaclesNow([]), canvas.visibleWorld());
      if (spot.offscreen) canvas.reveal?.({ x: spot.x, y: spot.y, ...size });
      return { x: spot.x, y: spot.y, side: spot.side, offscreen: spot.offscreen, size, target: { x: target.anchor.x - 1, y: target.anchor.y - 1, w: 2, h: 2 } };
    }
    const targetBox = unionBox(target.ids.map(boxOfTarget));
    if (!targetBox) return null;
    // CK-5 (release 146): a CARD made from highlighted words (the inline fallback, no Chat to hand to) goes through the shared placeSourced, on the right or left of the source card level with the passage line,
    // never over or moving a card; anything else (notes, diagrams, a card from a selection of objects) keeps placeNote.
    if (forCard && passage) {
      const placed = placeSourced({ source: targetBox, anchorY: targetBox.y + passage.dy, size, boxes: obstaclesNow(target.ids), siblings: childrenOf(passage.id), id: forCard, sourceId: passage.id, area: null });
      const vis = canvas.visibleWorld(), offscreen = !(placed.x < vis.x + vis.w && placed.x + size.w > vis.x && placed.y < vis.y + vis.h && placed.y + size.h > vis.y);
      if (offscreen) canvas.reveal?.({ x: placed.x, y: placed.y, ...size });
      return { x: placed.x, y: placed.y, side: placed.side, offscreen, size, target: targetBox };
    }
    const spot = placeNote(targetBox, size, obstaclesNow(target.ids), canvas.visibleWorld());
    if (spot.offscreen) canvas.reveal?.({ x: spot.x, y: spot.y, ...size });
    return { ...spot, size, target: targetBox };
  };
  const keep = (id, placement) => setPlacements(previous => ({ ...previous, [id]: placement }));
  // Where a result goes: the selection's middle, or a creation's insertion anchor.
  const anchorPoint = () => { const box = unionBox(target.ids.map(boxOfTarget)); return target.anchor || (box && { x: box.x + box.w / 2, y: box.y + box.h / 2 }); };
  const placeDiagram = spec => {
    const at = anchorPoint();
    if (!at) return null;
    const style = regionStyle(board(), at), layout = layoutDiagram(spec, style);
    const spot = placeResult(layout.bounds, at, obstaclesNow([]), canvas.visibleWorld());
    if (spot.offscreen) canvas.reveal?.({ x: spot.x, y: spot.y, w: layout.bounds.w, h: layout.bounds.h });
    return { kind: 'diagram', style, layout, x: spot.x, y: spot.y, dx: spot.dx, dy: spot.dy, offscreen: spot.offscreen, size: { w: layout.bounds.w, h: layout.bounds.h }, final: true };
  };
  useEffect(() => {
    // Streaming: the room is reserved once, before the first words show.
    if (state.status === 'streaming' && state.stream?.text && state.requestId && !placements[state.requestId]) { const room = placeFor(reserved()); if (room) keep(state.requestId, room); }
    // The finished note: it keeps its streamed place when it fits the room; a note placed for the first time (no stream)
    // or one longer than the room is placed once, now, before Accept is offered.
    const preview = state.preview;
    if (preview?.kind === 'note' && !placements[preview.requestId]?.final) {
      const final = noteSize(preview.text, canvas.measureNote), had = placements[preview.requestId];
      const fresh = had && final.h <= had.size.h && final.w <= had.size.w ? { ...had, size: final } : placeFor(final);
      // No target box (the selection is gone): no ghost; Accept then refuses it as stale.
      keep(preview.requestId, fresh ? { ...fresh, final: true } : { final: true });
    }
    // A diagram: the region's style, a deterministic layout, then one free spot near the anchor for the whole result
    // (inline-placement.js); nothing on the board moves. Off-screen, the camera goes to where it will land.
    if (preview?.kind === 'diagram' && !placements[preview.requestId]) { const spot = placeDiagram(preview.spec); keep(preview.requestId, spot || { final: true }); }
  }, [state.status, state.preview, state.requestId, !!state.stream?.text]); // eslint-disable-line react-hooks/exhaustive-deps

  // A7 card ghost: drawn once invisibly at the end of the column to learn its real size (waiting until its size holds
  // for two frames, up to a second), then placed once beside the selection and shown pale there.
  const isCard = preview => preview && (['card','proposal','compute','source_compute'].includes(preview.kind));
  // The ghost carries the prompt Accept will keep (cardTx), so its Prompt row makes it the card's exact size (A7).
  const ghostBlock = preview => withPrompt({ ...preview.block, id: cardId(preview.requestId) }, preview.frozen?.words);
  useEffect(() => {
    const preview = state.preview;
    if (!isCard(preview) || !['preview', 'proposal'].includes(state.status) || !canvas.cardGhost) { canvas.cardGhost?.clear(); return undefined; }
    const known = placements[preview.requestId];
    if (known?.size) { canvas.cardGhost.show(ghostBlock(preview), { dx: known.dx, dy: known.dy }); return undefined; }
    let alive = true, last = null, frames = 0;
    canvas.cardGhost.show(ghostBlock(preview), { hidden: true });
    const settle = () => {
      if (!alive) return;
      const box = canvas.cardGhost.measure();
      frames += 1;
      const steady = box && last && Math.abs(box.w - last.w) < 0.5 && Math.abs(box.h - last.h) < 0.5;
      if (!steady && frames < 60) { last = box; requestAnimationFrame(settle); return; }
      if (!box) { canvas.cardGhost.clear(); return; }
      const size = { w: box.w, h: box.h }, spot = placeFor(size, cardId(preview.requestId));
      if (!spot) { canvas.cardGhost.clear(); return; }
      const placed = { ...spot, final: true, dx: spot.x - box.x, dy: spot.y - box.y };
      keep(preview.requestId, placed);
      canvas.cardGhost.show(ghostBlock(preview), { dx: placed.dx, dy: placed.dy });
    };
    requestAnimationFrame(settle);
    return () => { alive = false; };
  }, [state.status, state.preview]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => canvas.cardGhost?.clear(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshBlockedPlacement = preview => {
    // A7: the spot the ghost shows must still be free. If something now takes it, the note is placed again and its new
    // ghost shown; Accept is pressed again. It never lands somewhere the learner did not see.
    const shown = (preview?.kind === 'note' || preview?.kind === 'diagram' || isCard(preview)) && placements[preview.requestId];
    if (shown?.size && !freeSpot({ x: shown.x, y: shown.y, ...shown.size }, canvas.obstacles(target.ids), unionBox(target.ids.map(boxOfTarget)))) {
      const again = preview.kind === 'diagram' ? placeDiagram(preview.spec) : placeFor(shown.size, isCard(preview) ? cardId(preview.requestId) : null);
      if (again) {
        // A card's offset is from its slot at the end of the column: the slot is where its ghost is drawn less its offset.
        const drawn = isCard(preview) && canvas.cardGhost.measure();
        const slot = drawn ? { x: drawn.x - shown.dx, y: drawn.y - shown.dy } : null;
        keep(preview.requestId, { ...again, final: true, ...(slot ? { dx: again.x - slot.x, dy: again.y - slot.y } : {}) });
        setMoved(preview.requestId);
        return true;
      }
    }
    return false;
  };
  const accept = async () => {
    if(state.preview?.kind==='tool_action'){
      const preview=state.preview,checked=validateToolAction(preview.raw,preview.frozen,board(),{...actionLive.current,locked:preview.targetIds?.some(id=>canvas.locked?.(id))});
      if(!checked.ok){setToolActionError(checked.errors[0]);return;}
      setToolActionError('');
      if(preview.action==='run_code'){codeReview.current?.scrollIntoView({block:'nearest'});codeReview.current?.querySelector('textarea')?.focus();}
      else{setEvidenceAction({requestId:preview.requestId,query:preview.query||''});if(evidenceDetails.current)evidenceDetails.current.open=true;}
      return;
    }
    if(state.preview?.kind==='image_action'){
      const preview=state.preview,checked=validateImageAction(preview.raw,preview.frozen,board(),{readOnly:imageAccess.current.readOnly,locked:canvas.locked?.(preview.targetId)});
      if(!checked.ok){setRemovalError(checked.errors[0]);return;}
      openRemoval(preview.action==='edit_image',preview.origin||preview.frozen.words||'');return;
    }
    if(!state.preview?.extraction&&refreshBlockedPlacement(state.preview))return;
    setMoved(null);
    const out = await session.accept(async preview => {
      let verifiedExtraction=null,verifiedPages=null;
      if(preview.sourceReadings){
        if(!config.verifySourceReadings)return{error:'Selected PDF pages are unavailable in this canvas.'};
        if(preview.kind==='source_compute'&&!sourceLive.current.sourcePlot)throw Error('The selected page output changed.');
        const current=()=>({blocks:board().blocks,ranges:selectedSourcePages(board().blocks,preview.frozen.ids,sourceLive.current.pages),scope:sourceLive.current.config.imageScope?.(),mode:sourceLive.current.mode,readOnly:sourceLive.current.readOnly||(preview.kind==='source_compute'&&!sourceLive.current.sourcePlot),locked:preview.frozen.ids.some(id=>canvas.locked?.(id))});
        verifiedPages=await config.verifySourceReadings({readings:preview.sourceReadings,frozen:preview.frozen,current});
        if(!cadLive.current)return{stale:{gone:true,text:'This editor closed.'}};
        if(refreshBlockedPlacement(preview))return{error:'The result moved to a free place. Check its preview, then Accept again.'};
      }

      if(preview.extraction){
        if(!config.verifyExtraction)return{error:'Image interpretation is unavailable in this canvas.'};
        const frozen=preview.frozen,image=frozen.extractionImage;
        const current=()=>({block:board().blocks.find(block=>block.id===image.id),scope:imageAccess.current.config.imageScope?.(),readOnly:imageAccess.current.readOnly||(preview.kind==='image_replacement'&&(replacementLive.current.mode!=='edit'||replacementLive.current.output!==preview.output)),locked:canvas.locked?.(image.id)});
        verifiedExtraction=await config.verifyExtraction({extraction:preview.extraction,before:image,ids:frozen.ids,scope:frozen.extractionScope,current});
        if(!cadLive.current)return{stale:{gone:true,text:'This editor closed.'}};
        // Source reads finish before measuring/placing native output. No asynchronous
        // work separates these checks from the native transaction below.
        if(refreshBlockedPlacement(preview))return{error:'The result moved to a free place. Check its preview, then Accept again.'};
      }
      const notebook=preview.frozen.toolSnapshot?.notebook;
      if(notebook){const current=await notebookEditor(notebook.id).capture();if(!cadLive.current)return{stale:{gone:true,text:'This editor closed.'}};canvas.syncNotebook(current);if(current.revision!==notebook.revision||JSON.stringify(current.cellIds)!==JSON.stringify(notebook.cellIds))return{stale:{content:true,text:'The notebook or selected cells changed.'}};}
      let appliedNotebook=null;
      canvas.flushEdits?.();
      const now = board();
      const frozen = preview.frozen;
      // A creation has no selection to go stale; what it read around its anchor is checked below instead.
      const check = target.creation ? { gone: [], content: false, relations: false } : staleness(frozen, now, canvas.cache, canvas.boardKey, canvas.describe);
      if (check.gone.length) return { stale: { gone: check.gone, text: 'The selection was deleted while this was being made.' } };
      if (check.content) return { stale: { content: true, text: 'The selection changed while this was being made.' } };
      if (check.relations && preview.kind !== 'edit') return { stale: { relations: true, text: 'Its connections changed since this was written.' } };
      // A creation read what was around its anchor: when that changed (words, links, the region's material), the result
      // may be outdated - say so and offer to regenerate; a pan or a zoom never does (creation §9).
      if (target.creation) {
        const live = { ...now, boxes: canvas.layout() };
        const fresh = buildCreationContext(live, target.anchor, { cache: canvas.cache, boardKey: canvas.boardKey, describeCard: canvas.describe, request: frozen.words || '', extras: config.extras?.() || {} });
        if (fresh.prints.context !== frozen.prints?.context) return { stale: { content: true, text: 'What is around it changed while this was being made.' } };
      }
      let tx;
      if(preview.kind==='image_replacement'){
        if(JSON.stringify(canvas.boxOf(preview.original.id))!==JSON.stringify(frozen.replacementBounds))return{error:'The image placement changed. Request a new preview.'};
        const made=imageReplacementTransaction(preview,{requestId:preview.requestId,board:now,bounds:frozen.replacementBounds,retainedSource:verifiedExtraction?.retainedSource,provenance:inlineProvenance({requestId:preview.requestId,mode:'edit',route:preview.route,frozen}),mode:replacementLive.current.mode,readOnly:replacementLive.current.readOnly,locked:canvas.locked?.(preview.original.id)});
        if(!made.ok)return{error:made.error};tx=made.tx;
      }else if (preview.kind === 'note') {
        const spot = placements[preview.requestId];
        if (!spot?.size) return { error: 'There is no place on the canvas beside the selection for this note.' };
        tx = explainTx({ requestId: preview.requestId, text: preview.text, frozen, board: now, boxes: { target: spot.target }, size: spot.size, place: spot, route: preview.route });
      } else if(preview.kind==='equation'){
        const candidate={kind:'equation',latex:equationLatex,...(preview.label?{label:preview.label}:{}),...(preview.assumptions?{assumptions:preview.assumptions}:{})};
        const point=target.creation?target.anchor:placeFor({w:420,h:90});
        const made=equationTransaction(candidate,{item:frozen.equationItem?now.items.find(item=>item.id===frozen.equationItem.id):null,frozen:frozen.equationItem,point,requestId:preview.requestId,readOnly,taken:now.items.map(item=>item.id)});
        if(!made.ok)return{error:made.error};tx=made.tx;
      } else if (preview.kind === 'diagram') {
        const spot = placements[preview.requestId];
        if (!spot?.layout) return { error: 'There is no place on the canvas for this diagram.' };
        const taken = new Set(['shapes', 'items', 'links', 'blocks', 'groups'].flatMap(list => (now[list] || []).map(entry => entry.id)));
        tx = toCanvasObjects(preview.spec, spot.layout, { requestId: preview.requestId, at: { x: spot.x, y: spot.y }, style: spot.style, taken });
      } else if (preview.kind === 'edit'||preview.kind==='annotations') {
        const again = preview.kind==='annotations'?validateInlinePlan(preview.raw.plan,frozen.toolSnapshot,now,canvas.layout(),{mode:'explain',requestId:preview.requestId,readOnly}):validateEdit(preview.raw, frozen, {...now,boxes:canvas.layout()});
        if (!again.ok) return { stale: { content: true, text: again.errors[0] || 'The edit no longer fits the selection.' } };
        tx = {...editTx({ requestId: preview.requestId, changes: again.changes,additions:again.additions,removals:again.removals }),kind:preview.kind};
        if(again.imageTransform){
          if(imageRevision?.requestId!==preview.requestId)return{error:imageError||'Wait for the image preview.'};
          const revision=await imageRevision.value.accept();
          if(!cadLive.current||!validateEdit(preview.raw,frozen,{...board(),boxes:canvas.layout()}).ok)return{stale:{content:true,text:'The image changed while accepting.'}};
          tx={...editTx({requestId:preview.requestId,changes:[{id:again.imageTransform.id,list:'blocks',field:'imageRevision',before:revision.before,after:revision.after}]}),retainedSources:revision.retainedSource?[revision.retainedSource]:[]};
        }
        if(notebook){const step=preview.raw.plan.steps[0];appliedNotebook=await notebookEditor(notebook.id).apply({path:notebook.path,expectedRevision:notebook.revision,cellIds:notebook.cellIds,edits:step.input.edits,splits:step.input.splits,requestId:preview.requestId});}
      } else {
        const computed=preview.kind==='source_compute'?validateSourceCompute(preview.raw,frozen,now,{...actionLive.current,locked:preview.raw.targetIds.some(id=>canvas.locked?.(id))}):preview.kind==='compute'?validateComputeResult(preview.raw,frozen,now,{...actionLive.current,locked:preview.raw.targetIds.some(id=>canvas.locked?.(id))}):null;
        if(computed&&!computed.ok)return{stale:{content:true,text:computed.errors[0]}};
        const block = computed?computed.preview.block:preview.kind === 'proposal' ? { ...preview.block, confirmedStart: true } : preview.block;
        // The ghost's spot, from the slot the card will take at the end of the column (where its ghost is drawn now).
        const spot = placements[preview.requestId], drawn = spot?.size && canvas.cardGhost?.measure();
        const place = drawn ? { side: spot.side, dx: spot.x - (drawn.x - spot.dx), dy: spot.y - (drawn.y - spot.dy) } : null;
        tx = cardTx({ requestId: preview.requestId, block, frozen, board: now, route: preview.route, place, parent: place && passage ? passage : null });
        if(computed)tx=stampComputation(tx,computed.preview,frozen);
      }
      if(verifiedExtraction&&preview.kind!=='image_replacement')tx=withExtraction(tx,{...verifiedExtraction,provenance:inlineProvenance({requestId:preview.requestId,mode:'explain',route:preview.route,frozen})});
      if(verifiedPages)tx=stampSourceReadings(tx,verifiedPages);
      const stillCurrent=!notebook||validateEdit(preview.raw,frozen,{...board(),boxes:canvas.layout()}).ok;
      const applied=cadLive.current&&stillCurrent&&canvas.apply(tx, preview.requestId, id => session.persisted(id));
      if(!applied&&appliedNotebook)await notebookEditor(notebook.id).restore({path:notebook.path,expectedRevision:appliedNotebook.revision,ipynb:JSON.parse(notebook.revision)});
      return applied ? { ok: true } : { stale: { gone: true, text: 'This canvas closed.' } };
    });
    if (out?.ok) onClose(true);
  };
  const reject = () => { session.reject(); onClose(true); };
  // CK-3: Explain selection makes its card without a preview step. Where the card is made here (no Chat to hand to), a finished card preview in Explain is accepted as soon as its place is known (its ghost measured,
  // up to 1.5 s), and once more if its place had to move. Owner 2026-12-03: a finished note, diagram or equation in Explain lands the same way, with no preview and no
  // Accept / Reject, and Ctrl+K closes (one Undo removes it, AdaptiveCanvas applyInline). Edit, annotations, computations and the paid proposal keep their preview.
  const autoAccept = mode === 'explain' && ['card', 'note', 'diagram', 'equation'].includes(state.preview?.kind) && !state.preview.extraction && !state.preview.sourceReadings; // one read from an image or from PDF pages keeps its review (uncertainties, readings) and Accept
  const autoAccepted = useRef({ id: null, n: 0 });
  useEffect(() => {
    const done = state.preview;
    if (!autoAccept || state.status !== 'preview' || state.accepted || readOnly || autoAccepted.current.id === done.requestId && autoAccepted.current.n >= 2) return undefined;
    // An equation is accepted from the LaTeX field, which takes the preview's LaTeX one render later.
    if (done.kind === 'equation' && equationLatex !== done.latex) return undefined;
    const ready = done.kind === 'equation' || !!placements[done.requestId]?.final || (done.kind === 'card' && !canvas.cardGhost);
    const timer = setTimeout(() => { autoAccepted.current = { id: done.requestId, n: autoAccepted.current.id === done.requestId ? autoAccepted.current.n + 1 : 1 }; accept(); }, ready ? 0 : 1500);
    return () => clearTimeout(timer);
  }, [state.status, state.preview, state.accepted, placements, moved, equationLatex]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { session.dispose('closed'); onClose(true); };

  const keyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation();
      // An open mode menu or Context popover closes first, focus back on its control; then the editor.
      if (modeOpen) { setModeOpen(false); box.current?.querySelector('[data-inline-mode-toggle]')?.focus(); return; }
      if (contextOpen) { setContextOpen(false); box.current?.querySelector('[data-inline-context]')?.focus(); return; }
      close();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && cadJob?.awaitingAccept && !cadPending && !readOnly) { event.preventDefault(); cadAccept('accept'); return; }
    // Ctrl/Cmd+Enter accepts a preview; a paid proposal starts only from its own Generate button.
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && state.status === 'preview' && state.preview?.kind !== 'proposal') { event.preventDefault(); accept(); }
  };
  const fieldKey = event => {
    // The open picker owns Up, Down, Enter, Tab and Esc; Esc closes the list, never the editor.
    if (pickerOpen && !event.nativeEvent.isComposing) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (matches.length) setActive(index => (index + (event.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
        return;
      }
      // A command typed in full (/notebook) is sent by this Enter, as in Chat (owner spec 2026-10-29 5.3); a partial word is picked.
      const exact = event.key === 'Enter' && offered.some(command => typedOf(command.name) === query || command.aliases?.includes(query));
      if ((event.key === 'Enter' || event.key === 'Tab') && !exact && !event.shiftKey && !event.ctrlKey && !event.metaKey && matches.length) { event.preventDefault(); choose(matches[Math.min(active, matches.length - 1)]); return; }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setPickerShut(true); return; }
    }
    const what = composerKey(event.nativeEvent);
    if (what !== 'send' || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    // Always require text (owner 2026-10-14): an empty prompt never sends, with or without a selection, like the Send button.
    if (state.status === 'proposal' || !(outgoing.trim() || (passageText && !command))) return;
    send();
  };

  // Where the popover goes: beside the target, never over it, inside the canvas surface (§10).
  const surface = canvas.surfaceSize();
  // Owner 2026-11-09: over highlighted words the window stands beside THOSE words (the live Range's rects, so it follows a pan), never over them; the overlay's own origin turns client
  // rects into canvas coordinates.
  const overlay = useRef(null);
  const marked = (() => {
    const origin = overlay.current?.getBoundingClientRect();
    if (!words || !origin) return null;
    if (settled) return settled; // placed once, against where the camera glide leaves the words
    let rects = []; try { rects = [...words.live.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0); } catch { rects = []; }
    if (!rects.length) rects = words.rects.map(rect => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height }));
    return rects.map(rect => ({ left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height }));
  })();
  const [, tick] = useState(0);
  // The canvas's box on the page (the overlay fills it): the viewport scrim leaves it out. Measured after mount, and again when the page or the canvas resizes (the Chat panel opening or dragging).
  const pageBox = overlay.current?.getBoundingClientRect();
  useLayoutEffect(() => {
    const again = () => tick(n => n + 1), watch = typeof ResizeObserver === 'function' && overlay.current ? new ResizeObserver(again) : null;
    watch?.observe(overlay.current); again();
    window.addEventListener('resize', again);
    return () => { watch?.disconnect(); window.removeEventListener('resize', again); };
  }, []);
  useEffect(() => {
    if (!words) return undefined;
    const again = () => tick(n => n + 1);
    document.addEventListener('scroll', again, true);
    return () => document.removeEventListener('scroll', again, true);
  }, [words]);
  useLayoutEffect(() => { if (words && !marked) tick(n => n + 1); }, [words, marked]);
  // HL-2: the dim's holes are the exact words (a highlight's live Range rects; the bulb's placement box is only a place, not words), the pill's marked Range and every explained passage.
  const markRects = (() => { try { return mark?.live ? [...mark.live.getClientRects()] : []; } catch { return []; } })();
  const dimHoles = pageBox ? mergeRects([...(highlight ? marked || [] : []), ...[...markRects, ...explainedRects()].map(rect => ({ left: rect.left - pageBox.left, top: rect.top - pageBox.top, width: rect.width, height: rect.height }))]) : [];
  const targetScreen = (() => {
    if (marked?.length) { const x = Math.min(...marked.map(r => r.left)), y = Math.min(...marked.map(r => r.top)); return { x, y, w: Math.max(...marked.map(r => r.left + r.width)) - x, h: Math.max(...marked.map(r => r.top + r.height)) - y }; }
    // A creation is placed by its insertion anchor, as a selection is by its box.
    const world = target.creation ? { x: target.anchor.x - 1, y: target.anchor.y - 1, w: 2, h: 2 } : unionBox(target.ids.map(boxOfTarget));
    if (!world) return null;
    return { x: world.x * view.z + view.x, y: world.y * view.z + view.y, w: world.w * view.z, h: world.h * view.z };
  })();
  // Placed for the room it may grow into (RESERVE), so a streamed preview never moves it: a spot above the target is held
  // by its bottom edge and grows up, any other by its top edge and grows down.
  const [height, setHeight] = useState(RESERVE);
  const [actual, setActual] = useState(110);
  useLayoutEffect(() => {
    const now = box.current?.offsetHeight || 0;
    if (Math.max(RESERVE, now) > height + 2) setHeight(Math.max(RESERVE, now));
    if (now && Math.abs(now - actual) > 2) setActual(now);
  });
  // Clamped to the surface, never over the target, the style panel or the bottom strip (minimap, zoom, composer, hooks):
  // the first spot clear of all of them, else the one that covers least (a phone-sized canvas).
  const place = (() => {
    const width = Math.min(W, surface.w - EDGE * 2);
    const clamp = (left, top) => ({ left: Math.max(EDGE, Math.min(left, surface.w - width - EDGE)), top: Math.max(EDGE, Math.min(top, surface.h - height - EDGE)) });
    // Over highlighted words: close to them, never over them (placeBesideWords: below, above, right, left; the toolbar and the bottom strip kept clear when it can).
    if (marked?.length) { const spot = placeBesideWords(marked, { w: width, h: height }, surface, { avoid: canvas.chromeRects(), edge: EDGE }); if (spot) return { left: spot.left, top: spot.top, up: spot.up, width }; }
    if (!targetScreen) return { ...clamp(EDGE, EDGE), width };
    const t = targetScreen, chrome = canvas.chromeRects();
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const tries = [[t.x, t.y + t.h + GAP], [t.x, t.y - GAP - height, true], [t.x + t.w + GAP, t.y], [t.x - GAP - width, t.y], [t.x + t.w - width, t.y + t.h + GAP], [t.x + t.w - width, t.y - GAP - height, true], [t.x + t.w + GAP, t.y + t.h - height], [t.x - GAP - width, t.y + t.h - height]].map(([left, top, up]) => ({ ...clamp(left, top), up: !!up }));
    const cost = spot => { const box = { x: spot.left, y: spot.top, w: width, h: height }; return overlap(box, t) * 4 + chrome.reduce((sum, rect) => sum + overlap(box, rect), 0); };
    return { ...tries.reduce((best, spot) => (cost(spot) < cost(best) ? spot : best)), width };
  })();

  // The mode menu and the Context popover open away from the target, where there is room for them.
  const shellTop = place.up ? place.top + height - actual : place.top;
  const roomBelow = surface.h - (shellTop + actual), roomAbove = shellTop;
  const popBelow = place.up ? roomAbove < 270 && roomBelow > roomAbove : roomBelow >= 270 || roomBelow > roomAbove;
  const preview = state.preview;
  const status = state.status;
  const streamText = state.stream?.text;
  const omittedTotal = prepared ? Object.values(prepared.context.omitted).reduce((sum, n) => sum + n, 0) : 0;
  // Point 8 (owner 2026-10-13), in the Context popover: the targets apart from the supporting material, what it was chosen
  // from and what the limits left out - never a reading of the whole canvas.
  const considered = prepared?.context.considered ?? 0;
  const writing = status === 'streaming' || (busy(status) && !preview);
  const equationChecked=preview?.kind==='equation'?validateEquationResult({latex:equationLatex}):null;
  const acceptable = (status === 'preview' || status === 'proposal') && preview && !state.accepted && (!equationChecked||equationChecked.ok) && (!preview.imageTransform || imageRevision?.requestId===preview.requestId);
  const z = view.z;
  return (
    <>
      {/* The overlay: the frozen target's outline and the ghost of what Accept adds (A7). Never in the board, the undo
          history, the thumbnail (data-thumbnail-hide) or an export; only the ghost itself takes the pointer, so nothing
          under it is clicked by mistake. */}
      {/* Owner 2026-11-09: while the window is open everything else dims, so only it stands out: the whole canvas (cards, toolbars) here, and the rest of the page (sidebar, header, the right Chat panel)
          by a viewport scrim outside the canvas's box, which a canvas-contained element could not cover. Neither takes the pointer. */}
      {/* HL-2: the words being explained and every explained passage drawn on a card are cut out of the dim, so their pink stays at full strength behind the window. */}
      <div data-inline-scrim data-thumbnail-hide aria-hidden="true" className="pointer-events-none absolute inset-0 z-[45] bg-black/40" style={dimHoles.length && pageBox ? { clipPath: scrimPath({ w: pageBox.width, h: pageBox.height }, dimHoles, 0) } : undefined} />
      {pageBox && createPortal(<div data-inline-scrim-page data-thumbnail-hide aria-hidden="true" className="pointer-events-none fixed inset-0 z-[45] bg-black/40"
        style={{ clipPath: scrimPath({ w: window.innerWidth, h: window.innerHeight }, [pageBox], 0) }} />, document.body)}
      <div ref={overlay} data-inline-ai-overlay data-thumbnail-hide aria-hidden="true" className="pointer-events-none absolute inset-0 z-[46] overflow-hidden">
        {/* The target is purple while the editor is open (owner 2026-10-13): its own canvas selection marks take --color-ai;
            every other selection stays blue. */}
        <style data-inline-target-color>{`${[...target.ids.flatMap(id => ['shape-id', 'item-id', 'block-id', 'link-for'].map(key => `[data-${key}="${CSS.escape(id)}"]`)),
          ...(target.groupId && target.wholeGroup ? [`[data-group-box="${CSS.escape(target.groupId)}"]`] : [])].join(',')}{--color-select:var(--color-ai)}`}</style>
        {/* A creation's insertion anchor: a subtle mark where the result will go near (creation §3); never saved. */}
        {target.creation && <div data-inline-anchor className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ai bg-white/80 dark:bg-[#202020]/80"
          style={{ left: target.anchor.x * z + view.x, top: target.anchor.y * z + view.y }} />}
        {target.ids.map(id => canvas.boxOf(id)).filter(Boolean).map((world, index) => (
          <div key={index} data-inline-target className="absolute rounded-md outline-2 outline-offset-4 outline-dashed outline-ai"
            style={{ left: world.x * z + view.x, top: world.y * z + view.y, width: world.w * z, height: world.h * z }} />
        ))}
        {(() => {
          // A7: the note Accept would add, pale, at exactly its placement and size, above everything; its connector along
          // the path Accept will draw. While it streams, the words fill the room reserved for them.
          const id = status === 'streaming' ? state.requestId : preview?.kind === 'note' ? preview.requestId : null;
          const g = id && placements[id];
          const text = status === 'streaming' ? streamText : preview?.kind === 'note' ? preview.text : null;
          if (!g?.size || !text) return null;
          const left = g.x * z + view.x, top = g.y * z + view.y, w = g.size.w * z, h = g.size.h * z;
          const port = (box, side) => ({ x: side === 'left' ? box.x : side === 'right' ? box.x + box.w : box.x + box.w / 2, y: side === 'top' ? box.y : side === 'bottom' ? box.y + box.h : box.y + box.h / 2 });
          const [fromSide, toSide] = FACING[g.side] || FACING.right;
          const from = port({ x: left, y: top, w, h }, fromSide);
          const t = g.target, to = port({ x: t.x * z + view.x, y: t.y * z + view.y, w: t.w * z, h: t.h * z }, toSide);
          return (
            <>
              {explainConnects(target.ids, board()) && <svg data-inline-ghost-link className="absolute inset-0 h-full w-full overflow-visible opacity-50"><line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#6b7280" strokeWidth={2 * z} strokeDasharray="6 5" /></svg>}
              <div data-inline-ghost data-ghost-kind="note" onPointerDown={event => event.stopPropagation()}
                className="pointer-events-auto absolute overflow-hidden rounded-[14px] border-2 border-dashed border-[#6b7280] bg-white/90 px-2 py-1.5 text-ink opacity-50 dark:bg-[#202020]/90"
                style={{ left, top, width: w, height: h, fontSize: 14 * z, lineHeight: 1.25 }}>
                {text}{status === 'streaming' && <span className="ml-0.5 inline-block h-[1em] w-[2px] animate-pulse bg-ink-3 align-middle" />}
              </div>
            </>
          );
        })()}
        {(() => {
          // A7: the card ghost (drawn by the canvas at the end of its column, offset here) is framed and covered at its spot,
          // which is free, so the pointer there reaches only the ghost; its connector along the path Accept will draw.
          const g = isCard(preview) && placements[preview.requestId];
          if (!g?.size || !['preview', 'proposal'].includes(status)) return null;
          const left = g.x * z + view.x, top = g.y * z + view.y, w = g.size.w * z, h = g.size.h * z;
          const port = (box, side) => ({ x: side === 'left' ? box.x : side === 'right' ? box.x + box.w : box.x + box.w / 2, y: side === 'top' ? box.y : side === 'bottom' ? box.y + box.h : box.y + box.h / 2 });
          const [fromSide, toSide] = FACING[g.side] || FACING.right;
          const from = port({ x: left, y: top, w, h }, fromSide), t = g.target, to = port({ x: t.x * z + view.x, y: t.y * z + view.y, w: t.w * z, h: t.h * z }, toSide);
          return (
            <>
              {explainConnects(target.ids, board()) && <svg data-inline-ghost-link className="absolute inset-0 h-full w-full overflow-visible opacity-50"><line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#6b7280" strokeWidth={2 * z} strokeDasharray="6 5" /></svg>}
              <div data-inline-ghost data-ghost-kind="card" onPointerDown={event => event.stopPropagation()} className="pointer-events-auto absolute rounded-xl border-2 border-dashed border-[#6b7280]/70"
                style={{ left, top, width: w, height: h }} />
            </>
          );
        })()}
        {(() => {
          // A diagram's ghost: its shapes and connectors, pale, exactly where Accept puts them, above everything.
          const replacement=preview?.kind==='image_replacement'&&preview.output==='diagram',spec=replacement?preview.content.spec:preview?.spec;
          const replacementLayout=replacement?layoutDiagram(spec):null;
          const g=replacement?{...preview.frozen.replacementBounds,layout:replacementLayout,size:replacementLayout.bounds}:preview?.kind === 'diagram' && placements[preview.requestId];
          if (!g?.layout || status !== 'preview') return null;
          const at = id => { const node = g.layout.nodes.find(entry => entry.id === id); return node && { x: (g.x + node.x) * z + view.x, y: (g.y + node.y) * z + view.y, w: node.w * z, h: node.h * z }; };
          const label = new Map(spec.shapes.map(shape => [shape.id, shape.label]));
          return (
            <div data-inline-ghost data-ghost-kind="diagram" onPointerDown={event => event.stopPropagation()} className="pointer-events-auto absolute opacity-60"
              style={{ left: g.x * z + view.x, top: g.y * z + view.y, width: g.size.w * z, height: g.size.h * z }}>
              <svg className="absolute overflow-visible" style={{ left: -(g.x * z + view.x), top: -(g.y * z + view.y), width: 1, height: 1 }}>
                {spec.connectors.map((link, i) => { const a = at(link.from), b = at(link.to); return a && b && <line key={i} x1={a.x + a.w / 2} y1={a.y + a.h / 2} x2={b.x + b.w / 2} y2={b.y + b.h / 2} stroke="#6b7280" strokeWidth={1.5 * z} strokeDasharray="6 4" />; })}
              </svg>
              {g.layout.nodes.map(node => { const box = at(node.id); return box && (
                <div key={node.id} className="absolute flex items-center justify-center rounded-md border-2 border-dashed border-[#6b7280] bg-white/90 px-1 text-center text-ink dark:bg-[#202020]/90"
                  style={{ left: box.x - (g.x * z + view.x), top: box.y - (g.y * z + view.y), width: box.w, height: box.h, fontSize: 12 * z }}>{label.get(node.id)}</div>
              ); })}
            </div>
          );
        })()}
        {['edit','annotations'].includes(preview?.kind)&&status==='preview'&&((preview.additions?.length||0)+(preview.removals?.length||0)>0)&&(()=>{
          const additions=preview.additions||[],shapes=additions.filter(entry=>entry.list==='shapes');
          const boxOf=id=>{const shape=shapes.find(entry=>entry.id===id)?.after;return shape?{x:Math.min(shape.x1,shape.x2),y:Math.min(shape.y1,shape.y2),w:Math.abs(shape.x2-shape.x1),h:Math.abs(shape.y2-shape.y1)}:canvas.boxOf(id);};
          return <svg data-inline-structural-preview className="absolute overflow-visible opacity-70" style={{left:0,top:0,width:1,height:1,pointerEvents:'none'}}><g transform={`translate(${view.x} ${view.y}) scale(${z})`}>
            {shapes.map(entry=><g key={entry.id}>{canvas.renderNativeShape?.(entry.after)}</g>)}
            {additions.filter(entry=>entry.list==='links').map(entry=>{const a=boxOf(entry.after.from),b=boxOf(entry.after.to);return a&&b&&<line key={entry.id} x1={a.x+a.w/2} y1={a.y+a.h/2} x2={b.x+b.w/2} y2={b.y+b.h/2} stroke="#6b7280" strokeWidth={2} strokeDasharray="6 4"/>;})}
            {(preview.removals||[]).map(entry=>{const at=canvas.boxOf(entry.id);return at&&<rect key={entry.id} x={at.x} y={at.y} width={at.w} height={at.h} fill="#b4231820" stroke="#b42318" strokeDasharray="6 4"/>;})}
          </g></svg>;
        })()}
        {/* A7: an edit, pale, in place over each object it changes - removed words struck through, added words marked, a
            style change shown on the new text. While it streams, the new words so far. The object is untouched until Accept. */}
        {(() => {
          const place = id => { const world = canvas.boxOf(id); return world && { left: world.x * z + view.x, top: world.y * z + view.y, minWidth: world.w * z, minHeight: world.h * z }; };
          // Over its own object, so it lets clicks through: the learner can still open and edit those words.
          const frame = 'absolute rounded-md border border-dashed border-ai bg-white/95 px-1 text-ink opacity-60 dark:bg-[#202020]/95';
          if (status === 'streaming' && state.stream?.edits) return Object.entries(state.stream.edits).map(([id, text]) => {
            const at = place(id);
            return at && <div key={id} data-inline-ghost data-ghost-kind="edit" data-ghost-for={id} className={frame} style={{ ...at, fontSize: 14 * z }}>{text}</div>;
          });
          if (!['edit','annotations'].includes(preview?.kind) || status === 'streaming') return null;
          return (preview.changes || []).map(change => {
            const at = place(change.id);
            if (!at) return null;
            if(change.native&&change.list==='blocks'&&change.bounds)return <div key={change.id} data-inline-native-preview data-ghost-for={change.id} className={`${frame} overflow-hidden p-2`} style={{left:change.bounds.x*z+view.x,top:change.bounds.y*z+view.y,width:change.bounds.w*z,height:change.bounds.h*z,fontSize:12*z}}><span>{change.appearance.title||change.appearance.type||'Card'}</span><p>Layout preview: {Math.round(change.bounds.w)} x {Math.round(change.bounds.h)}</p></div>;
            if(change.native&&change.list==='shapes'&&canvas.renderNativeShape)return <svg key={change.id} data-inline-native-preview data-ghost-for={change.id} className="absolute overflow-visible opacity-75" style={{left:0,top:0,width:1,height:1,pointerEvents:'none'}}><g transform={`translate(${view.x} ${view.y}) scale(${z})`}>{canvas.renderNativeShape(change.appearance)}</g></svg>;
            if(change.native){const proposed=change.bounds;return <div key={change.id} data-inline-native-preview data-ghost-for={change.id} className={frame} style={{...at,left:Number.isFinite(proposed.x)?proposed.x*z+view.x:at.left,top:Number.isFinite(proposed.y)?proposed.y*z+view.y:at.top,color:change.appearance.textColor,background:change.appearance.fill||undefined}}>{change.after||'Proposed style'}</div>;}
            if (change.structured) return <div key={change.id} data-inline-ghost data-ghost-kind="edit" data-ghost-for={change.id} data-card-edit-ghost className="absolute overflow-hidden rounded-md border border-dashed border-ai bg-white p-3 text-ink shadow-sm dark:bg-[#202020]" style={{ left: at.left, top: at.top, width: at.minWidth, height: at.minHeight }}>
              <p className="mb-2 text-xs font-semibold text-ink-2">Proposed revision</p>
              <CardEditPreview fields={change.fields} proposedOnly />
            </div>;
            const styled = Object.fromEntries((change.style || []).map(([key, , after]) => [key, after]));
            const look = { fontSize: (styled.fontSize || 14) * z, fontWeight: styled.bold ? 700 : undefined, fontStyle: styled.italic ? 'italic' : undefined, textDecoration: styled.underline ? 'underline' : undefined, color: styled.textColor || undefined };
            return (
              <div key={change.id} data-inline-ghost data-ghost-kind="edit" data-ghost-for={change.id} className={frame} style={{ ...at, ...look }}>
                {wordDiff(change.before, change.after).map((part, index) => (part.kind === 'same' ? <span key={index}>{part.t}</span>
                  : part.kind === 'del' ? <del key={index} data-ghost-del className="text-[#b42318]">{part.t}</del>
                    : <ins key={index} data-ghost-add className="bg-[#dcfce7] text-[#067647] no-underline">{part.t}</ins>))}
              </div>
            );
          });
        })()}
      </div>
      {/* The composer (owner brief 2026-10-13): one surface - the prompt, then a thin row of Context, the mode and Send along
          its bottom edge; output appears beneath the prompt only when there is some. */}
      <div ref={box} role="dialog" aria-label="Quick Edit" aria-modal="false" data-inline-ai data-keep-focus data-status={status} data-inline-command={command || undefined}
        onPointerDown={event => { event.stopPropagation(); if (!event.target.closest('[data-inline-mode-menu],[data-inline-mode-toggle]')) setModeOpen(false); if (!event.target.closest('[data-inline-context-popover],[data-inline-context]')) setContextOpen(false); if (pickerOpen && !event.target.closest('[data-inline-picker],[data-inline-prompt]')) setPickerShut(true); }}
        onDoubleClick={event => event.stopPropagation()} onContextMenu={event => event.stopPropagation()} onKeyDown={keyDown}
        style={{ left: place.left, width: place.width, ...(place.up ? { bottom: surface.h - place.top - height } : { top: place.top }) }}
        className="absolute z-50 flex flex-col rounded-xl border border-line bg-white p-3 text-sm text-ink shadow-[0_2px_12px_rgba(15,15,15,0.08)]">
        {/* What the request is about, for screen readers: the canvas keeps the selection highlighted; no header repeats it. */}
        <span data-inline-target-label className="sr-only">{targetLabel(target, board())}</span>
        <button type="button" data-inline-close aria-label="Close" title="Close (Esc)" onClick={close}
          className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-md text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ai"><X size={14} /></button>
        {/* The chosen command (CommandPill, shared with Chat): removing it keeps the words, the selection and the context. */}
        {showsPill(command) && <div className="mb-1.5 flex pr-7"><CommandPill name={command} disabled={busy(status)} onRemove={() => { setCommand(null); focusField(); }}
          className="h-6 gap-0.5 rounded-md pr-0.5 pl-1.5 text-xs" removeClassName="h-5 w-5" /></div>}
        {/* Owner 2026-11-09: the chip is just the first words (the full text is its tooltip); the x of this window closes it and clears the mark and the scrim. */}
        {passageText && <span data-inline-chip title={passageText} className={`${CHIP} mb-1.5 w-fit max-w-full px-2`}><span data-inline-chip-text className="min-w-0 truncate">{firstWords(passageText)}</span></span>}
        <textarea ref={field} rows={2} value={prompt} onChange={event => typing(event.target.value)} onKeyDown={fieldKey} data-inline-prompt
          aria-activedescendant={pickerOpen && matches.length ? `inline-command-${matches[Math.min(active, matches.length - 1)].name}` : undefined}
          aria-label={preview ? 'Refine the request' : mode === 'edit' ? 'What would you like to change?' : 'What would you like to understand?'}
          placeholder={target.creation ? 'What would you like to add or understand?' : mode === 'edit' ? 'What would you like to change?' : 'What would you like to understand?'}
          disabled={readOnly} style={{ maxHeight: PROMPT_H }}
          className="min-h-11 w-full resize-none overflow-y-auto border-0 bg-transparent p-0 pr-7 text-sm leading-5 outline-none placeholder:text-ink-3" />
        {readOnly && <p data-inline-readonly className="mt-1 text-xs text-ink-2">This canvas is view-only, so Edit and Explain can't add to it.</p>}
        {/* Output, beneath the prompt, only when there is some; a short status only while nothing has arrived. */}
        {state.notice && <p data-inline-notice className="mt-2 text-xs text-ink-2">{state.notice}</p>}
        {moved && moved === preview?.requestId && <p data-inline-moved role="status" className="mt-2 text-xs text-ink-2">Something is where this was going, so it has a new place on the canvas. Check it, then Accept again.</p>}
        {busy(status) && !streamText && !state.stream?.edits && <p data-inline-stage role="status" className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-ink-2"><Loader2 size={12} className="shrink-0 animate-spin" /><span className="truncate">{state.stage}{preview ? ' (your last preview stays until this one is ready)' : ''}</span></p>}
        {(writing && streamText) || (preview?.kind === 'note' && status !== 'streaming' && !autoAccept) ? (
          // While words stream in, the box keeps one height and scrolls: the composer never grows per chunk.
          <div data-inline-preview="note" data-scroll className={`mt-2 overflow-y-auto rounded-lg bg-hover/60 px-2 py-1.5 text-sm leading-5 whitespace-pre-wrap ${status === 'streaming' ? 'h-40' : 'max-h-40'}`}>
            {status === 'streaming' || !preview ? streamText : preview.text}
            {/* Owner 2026-12-03: a streamed note in Explain lands by itself; only one read from chosen PDF pages waits for Accept. */}
            {(status !== 'streaming' || Object.keys(sourcePages).length > 0) && <p className="mt-1 text-[11px] text-ink-3">{status === 'streaming' ? 'Writing. Not on the canvas until you accept.' : target.creation ? 'Adds an editable note at the insertion point.' : `Adds an editable note${target.ids.length === 1 ? ' with an arrow' : ''} beside the selection.`}</p>}
          </div>
        ) : null}
        {preview?.extraction&&<div data-inline-extraction className="mt-2 rounded-lg border border-line p-2 text-xs">
          <p className="font-medium">Image interpretation</p>
          <p>Check this result against the original image. Recognition is not verified, even when no uncertainty is reported.</p>
          {preview.extraction.uncertainties.map((item,index)=><p key={index} className="mt-1"><strong>{item.location}:</strong> {item.message}</p>)}
          <p className="mt-1 text-ink-3">Uses the selected image revision. {preview.kind==='image_replacement'?'Acceptance replaces the selected image and retains its original asset.':'Acceptance adds a separate result and retains the original.'}</p>
        </div>}
        {preview?.kind==='tool_action'&&<p data-inline-tool-action className="mt-2 text-xs">{preview.summary} Review {preview.action==='run_code'?'the input and execution confirmation':'the repository query'}, then choose {preview.action==='run_code'?'Review execution':'Search'} explicitly. Nothing has run.</p>}
        {toolActionError&&<p role="alert" className="text-xs">{toolActionError}</p>}
        {preview?.kind==='image_replacement'&&<div data-inline-image-replacement className="mt-2 max-h-56 overflow-auto rounded border border-line p-2 text-xs"><p>Replace this image with editable {preview.output}. Original asset retained; one Undo restores the image.</p>{preview.output==='equation'?<MathText expression={preview.content.latex} display/>:preview.output==='diagram'?<p>{preview.content.spec.shapes.length} shapes; resulting bounds {Math.ceil(layoutDiagram(preview.content.spec).bounds.w)} ? {Math.ceil(layoutDiagram(preview.content.spec).bounds.h)} canvas units. This may exceed the original image bounds; review the canvas preview.</p>:preview.output==='code'?<Code lang="text" lines={preview.content.block.code.split('\n')}/>:<table><thead><tr>{preview.content.block.columns.map((value,i)=><th key={i}>{value}</th>)}</tr></thead><tbody>{preview.content.block.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j} className="px-2">{value}</td>)}</tr>)}</tbody></table>}</div>}
        {preview?.kind==='image_action'&&<p data-inline-image-action className="mt-2 text-xs">{preview.summary} Continue to {preview.action==='edit_image'?'select a region and review its cost':'review cost and confirmation'}. No image job has started.</p>}
        {preview?.kind==='equation'&&!autoAccept&&<div data-inline-preview="equation" className="mt-2 space-y-2 rounded-lg border border-line p-2">
          {preview.label&&<p className="text-xs font-medium">{preview.label}</p>}
          <div data-equation-preview className="max-h-44 overflow-auto" style={{fontSize:24}}>{equationChecked?.ok?<MathText expression={equationLatex} display/>:<p role="alert" className="text-xs">{equationChecked?.error}</p>}</div>
          <textarea data-inline-equation-latex aria-label="Equation LaTeX" value={equationLatex} onChange={event=>setEquationLatex(event.target.value)} className="w-full rounded border border-line p-1 font-mono text-xs"/>
          {preview.assumptions?.map((text,index)=><p key={index} className="text-xs text-ink-2">Assumption: {text}</p>)}
          <p className="text-[11px] text-ink-3">{preview.frozen.equationItem?'Replaces this equation after acceptance.':'Adds a native editable equation; selected content stays unchanged.'} Rendering does not verify the mathematics.</p>
        </div>}
        {(state.stream?.edits && busy(status)) && (
          <div data-inline-preview="edit-stream" data-scroll className="mt-2 h-40 overflow-y-auto rounded-lg bg-hover/60 px-2 py-1.5 text-xs">
            {Object.entries(state.stream.edits).map(([id, text]) => <pre key={id} className="whitespace-pre-wrap font-mono text-[12px] text-[#1a7f37]">{text}</pre>)}
            <p className="mt-1 text-[11px] text-ink-3">Writing. Checked before you can accept.</p>
          </div>
        )}
        {['edit','annotations'].includes(preview?.kind) && !busy(status) && (
          <div data-inline-preview={preview.kind} data-scroll className="mt-2 max-h-48 overflow-y-auto rounded-lg bg-hover/60 px-2 py-1.5 text-xs">
            {preview.summary && <p className="mb-1 text-ink-2">{preview.summary}</p>}
            {(preview.additions||[]).map(entry=><p key={entry.id} data-inline-addition={entry.id} className="text-[#1a7f37]">Add {entry.list==='links'?'connector':'shape'}: {entry.after.text||entry.after.label||`${entry.after.from} → ${entry.after.to}`}</p>)}
            {(preview.removals||[]).map(entry=><p key={entry.id} data-inline-removal={entry.id} className="text-[#b42318]">Remove {entry.list==='links'?'connector':'shape'}: {entry.before.text||entry.before.label||entry.id}</p>)}
            {(preview.limitations||[]).map(text=><p key={text} className="text-ink-2">{text}</p>)}
            {preview.changes.map(change => (
              <div key={change.id} data-inline-change={change.id} className="mb-1.5">
                {change.structured ? <CardEditPreview fields={change.fields} /> : change.before !== change.after && <>
                  <pre data-before className="whitespace-pre-wrap font-mono text-[12px] text-[#b42318] line-through decoration-[#b42318]/50">{change.before}</pre>
                  <pre data-after className="whitespace-pre-wrap font-mono text-[12px] text-[#1a7f37]">{change.after}</pre>
                </>}
                {change.notice && <p className="text-ink-2">{change.notice}</p>}
                {change.style.map(([key, from, to]) => <p key={key} className="text-ink-2">{key === 'fontSize' ? 'Font size' : key === 'level' ? 'Level' : key}: {String(from ?? 'default')} → {String(to ?? 'default')}</p>)}
              </div>
            ))}
            {target.range && <p className="text-[11px] text-ink-3">Only the selected words change; the rest stays as it is.</p>}
          </div>
        )}
        {preview?.imageTransform && !busy(status) && <div data-inline-image-preview className="mt-2 rounded-lg bg-hover/60 p-2 text-xs">
          {imageRevision?.requestId===preview.requestId?<img src={imageRevision.value.previewURL} alt="Proposed image revision" className="max-h-48 w-full object-contain"/>:<p role="status">{imageError||'Preparing image preview'}</p>}
          <p className="mt-1 text-ink-2">Accept replaces this image with a saved revision. The original remains retained. Cancel may leave an unused stored upload; it never deletes the original.</p>
        </div>}
        {preview?.kind === 'diagram' && !busy(status) && !autoAccept && (
          <div data-inline-preview="diagram" data-scroll className="mt-2 max-h-40 overflow-y-auto rounded-lg bg-hover/60 px-2 py-1.5 text-xs">
            <p className="font-medium text-ink">Diagram: {preview.spec.shapes.length} shapes, {preview.spec.connectors.length} connectors{preview.spec.groups.length ? `, ${preview.spec.groups.length} groups` : ''}</p>
            <p className="mt-0.5 line-clamp-3 text-ink-2">{preview.spec.shapes.map(shape => shape.label).join(' · ')}</p>
            <p className="mt-1 text-[11px] text-ink-3">{placements[preview.requestId]?.offscreen ? 'Shown where it lands; ' : ''}Adds editable shapes and arrows to the canvas when you accept.</p>
          </div>
        )}
        {(['card','proposal','compute','source_compute'].includes(preview?.kind)) && !busy(status) && !autoAccept && (
          <div data-inline-preview={preview.kind} data-card-type={preview.block?.type} className="mt-2 rounded-lg bg-hover/60 px-2 py-1.5 text-xs">
            <p className="font-medium text-ink">{preview.kind==='source_compute'?'Plot from recognized page values':preview.kind==='compute'?(preview.operation.type==='polynomial_derivative'?'Exact polynomial check':'Computed from selected cells'):preview.route ? routeLabel(preview.route) : 'Card'}: {short(preview.block?.title || preview.describe?.title || '', 60)}</p>
            {(() => { const b = preview.block || {}; const words = [b.brief, b.caption, b.body, b.goal, b.operation?.request, typeof b.code === 'string' ? b.code : null].find(value => typeof value === 'string' && value.trim()) || preview.describe?.text; return words ? <p className="mt-0.5 line-clamp-3 text-ink-2">{short(words, 220)}</p> : null; })()}
            {['compute','source_compute'].includes(preview.kind)&&<ul data-compute-limitations className="mt-1 list-disc pl-4 text-[11px] text-ink-3">{preview.limitations.map((text,i)=><li key={i}>{text}</li>)}</ul>}
            <p className="mt-1 text-[11px] text-ink-3">Adds this card ({short(preview.block?.type, 20)}) to the canvas when you {preview.kind === "proposal" ? "generate" : "accept"}.</p>
          </div>
        )}
        {status === 'proposal' && (
          <div data-inline-paid role="group" aria-label="Paid generation" className="mt-2 rounded-lg bg-hover px-2 py-1.5 text-xs text-ink-2">
            <p>{state.proposal?.message || 'This uses paid generation.'} Starting it can cost money even if you later reject or undo the card; undoing is not a refund. Once started, the job runs on its card and can't be cancelled from here.</p>
            <div className="mt-1.5 flex justify-end gap-1.5">
              <button type="button" data-paid-cancel onClick={reject} className="h-7 rounded-lg border border-line bg-white px-2.5 text-ink hover:bg-hover">Cancel</button>
              <button type="button" data-paid-generate onClick={accept} disabled={!acceptable} className="h-7 rounded-lg bg-ink px-2.5 font-medium text-white disabled:opacity-40">Generate</button>
            </div>
          </div>
        )}
        {status === 'clarify' && state.clarify && (
          <div data-inline-clarify className="mt-2 rounded-lg bg-hover px-2 py-1.5 text-xs">
            <p className="flex items-start gap-1 text-ink"><CircleHelp size={13} className="mt-px shrink-0 text-ai" />{state.clarify.question}</p>
            {preview && <button type="button" data-inline-back onClick={() => session.back()} className="mt-1.5 flex items-center gap-1 rounded px-0.5 text-ink-2 hover:text-ink"><RotateCcw size={11} />Back to the preview</button>}
          </div>
        )}
        {status === 'stale' && state.stale && (
          <p data-inline-stale role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-[#b42318]">{state.stale.text} <button type="button" onClick={send} className="inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-ink hover:bg-hover"><RotateCcw size={11} />Regenerate</button></p>
        )}
        {/* A request the check did not let through: one short message, the prompt kept, nothing on the canvas. */}
        {cadJob && <div data-cad-inline-review className="mt-2 flex flex-col gap-2">
          <p role="status" className="text-xs text-ink-2">{cadJob.awaitingAccept ? 'Proposed CAD revision. Your current model stays unchanged until Accept.' : cadStage(cadJob.state)}{cadJob.error ? `: ${cadJob.error}` : ''}</p>
          {cadJob.awaitingAccept && <div className="flex h-56 flex-col"><CadPreview manifest={cadJob.manifest} active/></div>}
          <div className="flex justify-end gap-1.5"><button type="button" data-inline-reject onClick={()=>cadAccept('cancel')} disabled={cadPending} className="h-6 rounded-md border border-line px-2 text-xs">{cadJob.awaitingAccept ? 'Reject' : 'Cancel job'}</button>
          {cadJob.awaitingAccept && <button type="button" data-inline-accept onClick={()=>cadAccept('accept')} disabled={cadPending || readOnly} className="h-6 rounded-md bg-ink px-2 text-xs text-white">Accept</button>}</div>
          <p className="text-xs text-ink-2">Closing this editor keeps the saved job running. You can review it on the CAD card later.</p>
        </div>}
        {cadConfirmation && <PaidConfirm message="Generate this CAD revision? Bounded generation includes model and executor work." onCancel={()=>setCadConfirmation(null)} onGenerate={generateCad} />}
        {explainError && <p data-explain-edit-status role="status" className="mt-2 text-xs text-ink-2">{explainError}</p>}
        {(cadPending || cadError) && <p data-cad-submit-status role="status" className="mt-2 text-xs text-ink-2">{cadPending ? 'Saving the CAD job' : cadError}</p>}
        {handoffError && <p data-inline-handoff-refused role="status" className="mt-2 text-xs text-ink-2">{handoffError}</p>}
        {refused && <p data-inline-unsupported={refused} role="status" className="mt-2 text-xs text-ink-2">{unsupportedText(refused)}</p>}
        {state.declined && <p data-inline-decision={state.declined.decision} role="status" className="mt-2 text-xs text-ink-2">{state.declined.message}</p>}
        {state.error && <p data-inline-error role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-[#b42318]">{state.error}
          {state.retry && <button type="button" data-inline-retry onClick={send} className="inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-ink hover:bg-hover"><RotateCcw size={11} />Try again</button>}</p>}
        {(preview && status !== 'proposal' && !autoAccept) && (
          <div className="mt-2 flex items-center justify-end gap-1.5">
            <button type="button" data-inline-reject onClick={reject} className="h-6 rounded-md border border-line bg-white px-2 text-xs text-ink outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ai">Reject</button>
            <button type="button" data-inline-accept onClick={accept} disabled={!acceptable || readOnly} title={busy(status) ? 'Waiting for the new version' : `Accept (${keyLabel('Mod+Enter')})`}
              className="flex h-6 items-center gap-1 rounded-md bg-ink px-2 text-xs font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-ai disabled:opacity-40"><Check size={12} />{preview.kind==='tool_action'?'Review action':preview.kind==='image_action'?'Review image action':'Accept'}</button>
          </div>
        )}
        {/* The count, only near the supported limit or past it: nothing is cut, Send waits and says what to do. */}
        {outgoing.length >= NEAR && <p data-inline-count className={`mt-1 text-right text-[11px] ${outgoing.length > PROMPT_MAX ? 'text-[#b42318]' : 'text-ink-3'}`}>{outgoing.length} / {PROMPT_MAX}{outgoing.length > PROMPT_MAX ? ' - shorten it to send' : ''}</p>}
        {codeTarget&&config.prepareCodeRun&&<div ref={codeReview} className="mt-2 rounded-lg border border-line p-2 text-xs">
          {codeRun?<InlineCodeRunPreview key={codeRun.key} {...codeRun} onClose={()=>setCodeRun(null)}/>:<>
            <p>Run this entire Code box as a JavaScript async function body. Use an explicit return; Python and other languages are unavailable. Results never modify the canvas.</p>
            <label>JSON input<textarea data-inline-code-input onKeyDown={e=>e.stopPropagation()} value={codeInput} onChange={e=>setCodeInput(e.target.value)} className="w-full rounded border border-line p-1"/></label>
            <button type="button" data-inline-code-review disabled={busy(status)||codeTarget.lang!=='javascript'} onClick={openCodeRun} className="rounded border border-line px-2 py-1">Review execution</button>
          </>}
          {codeRunError&&<p role="alert">{codeRunError}</p>}
        </div>}
        {imageTarget&&config.prepareBackground&&<div className="mt-2 rounded-lg border border-line p-2 text-xs">
          {removal?.regional?<RegionalImageEdit key={removal.key} session={removal} onApply={applyRemoval} onClose={()=>setRemoval(null)}/>:removal?<BackgroundRemovalPreview key={removal.key} controller={removal.controller} savedEnvelope={removal.savedEnvelope} onApply={applyRemoval} onClose={()=>setRemoval(null)}/>:<>
            <button type="button" data-inline-remove-background disabled={busy(status)||!imageTarget.fileRef?.source||imageTarget.fileRef?.meta?.type!=='image/png'} onClick={()=>openRemoval(false)} className="rounded border border-line px-2 py-1 disabled:opacity-50">Remove background</button>
            {config.prepareRegional&&<button type="button" data-inline-edit-region disabled={busy(status)||!imageTarget.fileRef?.source||imageTarget.fileRef?.meta?.type!=='image/png'} onClick={()=>openRemoval(true)} className="ml-2 rounded border border-line px-2 py-1 disabled:opacity-50">Edit image region</button>}
            <p className="mt-1 text-ink-3">Requires a saved PNG image. Availability and maximum reservation are checked before explicit confirmation.</p>
          </>}
          {removalError&&<p role="alert">{removalError}</p>}
        </div>}
        {imageTarget&&config.verifyExtraction&&<label className="mt-2 block text-xs">Replace image with native content <select data-image-replacement-output aria-label="Image replacement output" value={replacementOutput} disabled={mode!=='edit'||busy(status)} onChange={e=>setReplacementOutput(e.target.value)} className="ml-2 rounded border border-line"><option value="">No replacement</option>{['table','equation','code','diagram'].map(value=><option key={value} value={value}>{value}</option>)}</select></label>}
        {!!pdfTargets.length&&config.verifySourceReadings&&<fieldset data-inline-source-pages className="mt-2 rounded-lg border border-line p-2 text-xs"><legend>Read selected PDF pages</legend><p className="text-ink-3">Choose pages explicitly in Explain. Only available extracted text is read; partial coverage is disclosed.</p>{pdfTargets.map(block=><div key={block.id} className="mt-1 flex items-center gap-2"><label><input type="checkbox" disabled={mode!=='explain'||busy(status)} checked={Object.hasOwn(sourcePages,block.id)} onChange={e=>setSourcePages(previous=>{const next={...previous};if(e.target.checked)next[block.id]='';else delete next[block.id];return next;})}/> {short(block.fileRef.meta?.name||block.title||'PDF',45)}</label>{Object.hasOwn(sourcePages,block.id)&&<input type="number" min="1" step="1" aria-label={`Page for ${block.fileRef.meta?.name||block.title||block.id}`} value={sourcePages[block.id]} disabled={mode!=='explain'||busy(status)} onChange={e=>setSourcePages(previous=>({...previous,[block.id]:e.target.value}))} className="w-20 rounded border border-line px-1"/>}</div>)}<label className="mt-2 block"><input type="checkbox" data-source-plot checked={sourcePlot} disabled={mode!=='explain'||busy(status)} onChange={e=>setSourcePlot(e.target.checked)}/> Recognize numeric values and preview a plot</label></fieldset>}
        {preview?.kind==='source_compute'&&<div data-recognized-source-values className="mt-2 max-h-48 overflow-auto text-xs"><p>Review recognized values before accepting. Recognition is not independently verified.</p><table><thead><tr>{preview.table.columns.map((value,i)=><th key={i}>{value}</th>)}</tr></thead><tbody>{preview.table.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j} className="px-2">{value}</td>)}</tr>)}</tbody></table><ul>{preview.uncertainties.map((value,i)=><li key={i}>{value.location}: {value.message}</li>)}</ul></div>}
        {preview?.sourceReadings&&<ul data-source-readings className="mt-2 text-xs text-ink-2">{preview.sourceReadings.map((entry,i)=><li key={i}>Page {entry.range.page}: {entry.coverage==='partial'?'Partial extracted text - not the whole page':'Extracted text only - images and layout not verified'}.</li>)}</ul>}
        {config.repositoryEvidence&&<details ref={evidenceDetails} data-inline-repository-evidence className="mt-2 rounded-lg border border-line p-2 text-xs">
          <summary className="cursor-pointer text-ink-2">Search this repository</summary>
          <label className="mt-2 block"><input type="checkbox" checked={evidenceScopeEnabled} onChange={event=>setEvidenceScopeEnabled(event.target.checked)}/> Allow this inline request to propose a search of this repository</label>
          <div className="mt-2 max-h-64 overflow-auto" data-scroll><InlineRepositoryEvidence {...config.repositoryEvidence} contextKey={canvas.boardKey} suggestedQuery={evidenceAction}/></div>
        </details>}
        <div className="mt-2 flex items-center gap-2">
          {SHOW_CONTEXT_BUTTON && <button type="button" data-inline-context aria-haspopup="dialog" aria-expanded={contextOpen} title="What this request includes"
            onClick={() => { setModeOpen(false); setContextOpen(open => !open); }}
            className="rounded-md px-1 py-0.5 text-xs text-ink-2 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ai">Context</button>}
          <div className="relative ml-auto flex items-center gap-1.5">
            {/* Depth rides only on a command's line (handed to Chat, which sends the board's Depth); a plain Explain or Edit ignores it. */}
            {command && depthSettings && <DepthMenu settings={depthSettings} disabled={busy(status)} />}
            {/* Owner 2026-11-09: over highlighted words (or a passage handed over by the Markdown bulb) the only mode is Explain selection: a fixed label, no dropdown. */}
            {wordsSubject ? <span data-inline-mode-label data-inline-mode-current="explain" className="flex h-7 items-center px-1.5 text-xs text-ink-2">Explain selection</span> : <>
            <button type="button" data-inline-mode-toggle data-inline-mode-current={mode} aria-haspopup="menu" aria-expanded={modeOpen} disabled={busy(status)} title="Quick Edit mode"
              onClick={() => { setContextOpen(false); setModeOpen(open => !open); }}
              className="flex h-7 items-center gap-0.5 rounded-md px-1.5 text-xs text-ink-2 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ai disabled:opacity-40">
              {MODES.find(([value]) => value === mode)[1]}<ChevronDown size={12} />
            </button>
            {modeOpen && (
              <div role="menu" data-inline-mode-menu aria-label="Mode" className={`absolute right-9 z-50 w-44 rounded-lg border border-line bg-white p-1 shadow-[0_2px_12px_rgba(15,15,15,0.12)] ${popBelow ? 'top-full mt-1' : 'bottom-full mb-1'}`}>
                {MODES.map(([value, label]) => (
                  <button key={value} type="button" role="menuitemradio" aria-checked={mode === value} data-inline-mode={value}
                    disabled={(target.creation || fileLocked || cardEditReason) && value === 'edit'} title={value !== 'edit' ? undefined : target.creation ? 'Select something to edit.' : fileLocked ? undefined : cardEditReason || undefined}
                    onClick={() => { changeMode(value); setModeOpen(false); focusField(); }}
                    className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-xs text-ink outline-none hover:bg-hover focus-visible:bg-hover disabled:text-ink-3 disabled:hover:bg-transparent">
                    <span className="flex w-3.5 justify-center">{mode === value && <Check size={13} className="text-ai" />}</span>{label}
                  </button>
                ))}
                {target.creation && <p data-inline-edit-disabled className="px-2 pt-0.5 pb-1 text-[11px] text-ink-3">Select something to edit.</p>}
                {cardEditReason && !fileLocked && <p data-inline-edit-disabled className="px-2 pt-0.5 pb-1 text-[11px] text-ink-3">{cardEditReason}</p>}
              </div>
            )}
            </>}
            {busy(status) ? (
              // A second press of a double press lands here as detail 2: it never stops the request it just sent.
              <button type="button" data-inline-stop aria-label="Stop" title="Stop" onClick={event => { if (event.detail < 2) session.cancel(); }}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-danger-fill text-white outline-none hover:bg-danger-fill-hover active:bg-danger-fill-hover focus-visible:ring-2 focus-visible:ring-ai"><Square size={10} fill="currentColor" /></button>
            ) : (
              <button type="button" data-inline-submit aria-label={preview ? 'Refine' : 'Send'} title={preview ? 'Refine (Enter)' : 'Send (Enter)'}
                disabled={!!cadJob || cadPending || readOnly || status === 'proposal' || !(outgoing.trim() || (passageText && !command)) || outgoing.length > PROMPT_MAX} onClick={send}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-ai disabled:bg-hover disabled:text-ink-3"><ArrowUp size={15} /></button>
            )}
          </div>
        </div>
        {/* The / picker: the registry's Ctrl+K commands for this canvas, filtered as the line is typed. Up/Down move,
            Enter or Tab picks, Esc closes the list (never the editor); a click picks too. Focus stays in the prompt. */}
        {pickerOpen && (
          <div role="listbox" aria-label="Commands" data-inline-picker data-scroll
            className={`absolute left-0 z-50 max-h-64 w-72 max-w-full overflow-y-auto rounded-xl border border-line bg-white p-1 text-xs shadow-[0_2px_12px_rgba(15,15,15,0.12)] ${popBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'}`}>
            {matches.length ? matches.map((entry, index) => (
              <button key={entry.name} id={`inline-command-${entry.name}`} type="button" role="option" aria-selected={index === Math.min(active, matches.length - 1)} data-inline-command-option={entry.name}
                onMouseEnter={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(entry)}
                className={`flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left ${index === Math.min(active, matches.length - 1) ? 'bg-hover' : ''}`}>
                <CommandMark name={entry.name} className="text-sm text-ink" /><span className="truncate text-ink-2">{descFor(entry, 'ctrlk')}</span>
              </button>
            )) : <p data-inline-picker-none className="px-2 py-1.5 text-ink-2">No Ctrl+K command matches.</p>}
          </div>
        )}
        {/* Point 8: the Context popover - anchored, bounded and scrolling, never part of the composer's own height. */}
        {contextOpen && (
          <div role="dialog" aria-label="Context" data-inline-context-popover data-scroll
            className={`absolute left-0 z-50 max-h-64 w-80 max-w-full overflow-y-auto rounded-xl border border-line bg-white p-2 text-xs text-ink-2 shadow-[0_2px_12px_rgba(15,15,15,0.12)] ${popBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'}`}>
            {!prepared ? <p>Preparing context</p> : (
              <ul data-inline-context-list className="space-y-0.5">
                <li data-inline-context-target className="font-medium text-ai">{target.creation ? 'Adding at the insertion point' : `Selected${mode === 'edit' ? ' · the only thing an edit changes' : ''}`}</li>
                {target.creation && <li data-inline-context-entry="anchor" className="pl-2">{prepared.context.related.length ? 'Nothing selected; read with what is around it.' : 'Empty canvas here: your words and the default look.'}</li>}
                {prepared.context.target.objects.map(entry => <li key={entry.id} data-inline-context-entry="selected" className="truncate pl-2">{LABEL[entry.type] || entry.type}{entry.flattened ? ' (flattened image)' : ''} · {short(target.range && target.range.id === entry.id ? target.range.text : entry.text)}</li>)}
                {!selectionOnly && <li data-inline-context-group="supporting" className="pt-1 font-medium text-ink">Supporting · read-only{prepared.context.related.length ? '' : ': none found'}</li>}
                {prepared.context.related.map(entry => <li key={entry.id} data-inline-context-entry="supporting" className="truncate pl-2">{RELATION[entry.relation] || entry.relation} · {LABEL[entry.type] || entry.type} · {short(entry.text)}</li>)}
                {prepared.context.target.group && <li className="truncate pl-2">group “{short(prepared.context.target.group.label || 'untitled', 30)}”</li>}
                {prepared.context.metadata.conversation?.length > 0 && <li className="pl-2">{prepared.context.metadata.conversation.length} available conversation turns (bounded)</li>}
                {prepared.context.metadata.sources?.length > 0 && <li className="pl-2">{prepared.context.metadata.sources.length} attached source references (listed, content not read)</li>}
                {prepared.context.metadata.canvasTitle && <li className="truncate pl-2">canvas title “{short(prepared.context.metadata.canvasTitle, 40)}” (background only)</li>}
                {prepared.context.style && <li data-inline-context-style className="truncate pl-2">look to match: {prepared.context.style.from ? `${prepared.context.style.kind} shapes, ${prepared.context.style.route} arrows` : 'the default (nothing drawn nearby)'}</li>}
                <li data-inline-context-group="limits" className="pt-1 font-medium text-ink">Limits</li>
                {selectionOnly ? <li className="pl-2">Surroundings left out (selection only).</li>
                  : <li data-inline-context-scope className="pl-2">{considered > 0 ? `Chosen by relevance from ${considered} other object${considered === 1 ? '' : 's'} on the canvas. The rest were not sent.` : 'Nothing else is on the canvas.'}</li>}
                {omittedTotal > 0 && <li className="pl-2">{omittedTotal} more relevant left out by the limits.</li>}
              </ul>
            )}
            {!target.creation && <label className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-ink"><input type="checkbox" data-inline-selection-only checked={selectionOnly} disabled={busy(status) || !!preview} title={preview ? 'This preview was made with this scope. Reject it to change the scope.' : undefined} onChange={event => setSelectionOnly(event.target.checked)} className="h-3 w-3 accent-[var(--color-ai)]" />Selection only</label>}
          </div>
        )}
      </div>
    </>
  );
}
