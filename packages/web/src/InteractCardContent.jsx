import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import AnimatedScene from './AnimatedScene.jsx';
import { MathText } from './MathText.jsx';
import { ShowPurposes } from './SceneControls.jsx';
import ProgramScene from './explain-program/ProgramScene.jsx';
import { InteractIntro } from './InteractSupportPanels.jsx';
import { cardLayout, layoutProblems } from './interact-card-layout.js';

// INT-06-C02: the body of an /interact card, a scoped composition around the existing players (not a new player or a new look). The title is
// the card's own header; this draws, in the order of interact-card-layout.js cardLayout: the description, the supporting panels, the main
// scene, its external timeline and the experiment controls, with no explanatory text under the scene or the controls.
//   program main: ProgramScene draws all of it (its own transport and Interact box), given the composition.
//   spec main: AnimatedScene under the same InteractIntro, with the experiments' purpose sentences off.
// A composition that does not hold together draws the existing program-error block, never a partial card.

// The spec route has no manifest to measure with: the card grows by the intro's and the controls' measured heights together.
function SpecComposition({ block, composition, onChange, onChangeQuiet, onAskAnimation, onControlsHeight }) {
  const intro = useRef(null);
  const [introH, setIntroH] = useState(0), [controlsH, setControlsH] = useState(0);
  useLayoutEffect(() => {
    if (!intro.current) return undefined;
    const observer = new ResizeObserver(() => setIntroH(intro.current ? intro.current.offsetHeight + 8 : 0));
    observer.observe(intro.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { onControlsHeight?.(introH + controlsH); }, [introH, controlsH]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onControlsHeight?.(0), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div ref={intro}><InteractIntro composition={composition} block={block} mainInputs={block.inputs || {}} /></div>
      <ShowPurposes.Provider value={false}>
        <AnimatedScene block={block} interact={!!block.explain?.revision} onChange={onChange} onChangeQuiet={onChangeQuiet} onAskRegion={onAskAnimation} onControlsHeight={setControlsH} />
      </ShowPurposes.Provider>
    </div>
  );
}

// The card's formula and assumptions (composition.foldOut, owner 2026-12-03): one collapsed row under the controls, "Formula and assumptions", in the
// collapsed-row pattern of SourcesDisclosure.jsx. Open, the formula typeset (MathText) and the assumptions. Absent when there are neither.
function FormulaAndAssumptions({ foldOut, onHeight }) {
  const root = useRef(null);
  const assumptions = foldOut.assumptions ?? [];
  // The card's frame is sized for its content; it grows by exactly this row (and by the open list), so nothing else on the card moves.
  useEffect(() => {
    if (!root.current) return undefined;
    const observer = new ResizeObserver(() => onHeight(root.current ? root.current.offsetHeight : 0));
    observer.observe(root.current);
    return () => { observer.disconnect(); onHeight(0); };
  }, [onHeight]);
  if (!foldOut.formula && !assumptions.length) return null;
  return (
    <div ref={root} className="shrink-0 pt-2">
      <details data-formula-assumptions className="group/fold rounded-lg border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-1.5 text-xs text-ink-2 select-none hover:text-ink [&::-webkit-details-marker]:hidden">
          <ChevronRight size={13} className="transition-transform group-open/fold:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
          Formula and assumptions
        </summary>
        <div className="space-y-2 border-t border-line px-3 pt-2 pb-3 text-sm text-ink">
          {foldOut.formula && <p data-formula-assumptions-formula><MathText expression={foldOut.formula} /></p>}
          {assumptions.length > 0 && (
            <ul data-formula-assumptions-list className="list-disc space-y-1 pl-5 text-ink-2">
              {assumptions.map((assumption, index) => <li key={index}>{assumption}</li>)}
            </ul>
          )}
        </div>
      </details>
    </div>
  );
}

// A program card with a fold-out: the scene's own controls height and the row's height together are what the card grows by.
function ProgramWithFoldOut({ foldOut, onControlsHeight, ...scene }) {
  const [controlsH, setControlsH] = useState(0), [foldH, setFoldH] = useState(0);
  useEffect(() => { onControlsHeight?.(controlsH + foldH); }, [controlsH, foldH]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onControlsHeight?.(0), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ProgramScene {...scene} onControlsHeight={setControlsH} />
      <FormulaAndAssumptions foldOut={foldOut} onHeight={setFoldH} />
    </div>
  );
}

export default function InteractCardContent({ block, composition, preview = false, onChange, onChangeQuiet, onAskAnimation, onControlsHeight, onProgramFrame, onFile }) {
  if (composition.problems || layoutProblems(cardLayout(composition)).length) {
    return (
      <div data-interact-composition-error role="alert" className="grid min-h-24 place-content-center p-4 text-center text-xs text-red-700">
        <span>This card could not be put together.</span>
      </div>
    );
  }
  // a card composed before the fold-out (no composition.foldOut) renders exactly as before
  if (block.program && composition.foldOut) {
    return <ProgramWithFoldOut foldOut={composition.foldOut} composition={composition} preview={preview} block={block} onChange={onChange} onChangeQuiet={onChangeQuiet} onControlsHeight={onControlsHeight} onProgramFrame={onProgramFrame} onFile={onFile} />;
  }
  if (block.program) {
    return <ProgramScene composition={composition} preview={preview} block={block} onChange={onChange} onChangeQuiet={onChangeQuiet} onControlsHeight={onControlsHeight} onProgramFrame={onProgramFrame} onFile={onFile} />;
  }
  return <SpecComposition block={block} composition={composition} onChange={onChange} onChangeQuiet={onChangeQuiet} onAskAnimation={onAskAnimation} onControlsHeight={onControlsHeight} />;
}
