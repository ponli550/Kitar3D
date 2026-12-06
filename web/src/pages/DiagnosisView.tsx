import { useState } from 'react';
import type { AgentRun, Analysis, Combined, CombineMaking, Handover, IdeaMaking, Ideas, PriceChanges, WorthWhatIf } from '../types';
import { StartForm, type StartInput } from '../components/StartForm';
import { CombinePanel } from '../components/CombinePanel';
import { FlowDiagram } from '../components/FlowDiagram';
import { diagnosisRows } from '../components/flows';
import { SafetyGate } from '../components/SafetyGate';
import { QuestionCard } from '../components/QuestionCard';
import { PhotoDrop } from '../components/PhotoDrop';
import { VerdictCard } from '../components/VerdictCard';
import { PriceWhatIf } from '../components/PriceWhatIf';
import { UnknownItem } from '../components/UnknownItem';
import { RepairSteps } from '../components/RepairSteps';
import { PartsSheet } from '../components/PartsSheet';
import { JobCard } from '../components/JobCard';
import { TraceList } from '../components/TraceList';
import { RuleLog } from '../components/RuleLog';
import './pages.css';

export type DiagnosisProps = {
  run: AgentRun | null; busy?: boolean; error?: string | null;
  onStart: (input: StartInput) => void; onUnplug: () => void; onAnswer: (answer: string) => void;
  onPartPhoto: (photo: File) => void; onUpcycle: (handover: Handover) => void; onReset: () => void;
  /** The 50% rule run again with typed prices. Left out, the what-if panel is not shown. */
  whatIf?: WorthWhatIf | null; onWhatIf?: (changes: PriceChanges) => void;
  /** Set when the item has no parts file: the page shows what can still be done instead of the start form. */
  unknown?: Analysis | null;
  /** Upcycle ideas for that item, and the request for them. */
  ideas?: Ideas | null; onIdeas?: () => void;
  /** Fetches an example's picture as a file. Left out, the examples fill in text only. */
  loadPhoto?: (src: string, name: string) => Promise<File>;
  /** Several items, one idea. Left out with onCombine, that section is not shown. */
  combined?: Combined | null; onCombine?: (photos: File[]) => void; onImprove?: () => void; onCombineClear?: () => void;
  /** Making a chosen idea with the user's own Hi3D account. Left out, ideas have no "Make this one". */
  making?: CombineMaking;
  /** The same for an idea made from one item. */
  ideaMaking?: IdeaMaking;
};

/** One item, from photo to verdict. It only shows what the agent response holds; all requests are made by the caller. */
export function DiagnosisView({ run, busy = false, error, onStart, onUnplug, onAnswer, onPartPhoto, onUpcycle, onReset, whatIf = null, onWhatIf, unknown = null, ideas = null, onIdeas, loadPhoto, combined = null, onCombine, onImprove, onCombineClear, making, ideaMaking }: DiagnosisProps) {
  const [step, setStep] = useState<number | undefined>();
  const [partPhoto, setPartPhoto] = useState<File | null>(null);
  const steps = run?.suggestion?.steps ?? [];
  const activePart = steps.find(s => s.n === step)?.part ?? null;
  const waiting = run?.status === 'waiting_user' ? run.waiting_for : null;
  return (
    <div className="k-page">
      <div className="k-page__main">
        {!run && unknown && <UnknownItem analysis={unknown} onReset={onReset} ideas={ideas} onIdeas={onIdeas} busy={busy} making={ideaMaking} />}
        {!run && !unknown && <StartForm onSubmit={onStart} busy={busy} error={combined ? null : error} loadPhoto={loadPhoto} />}
        {!run && !unknown && onCombine && <CombinePanel result={combined} busy={busy} error={combined ? error : null} onCombine={onCombine} onImprove={onImprove} onClear={onCombineClear ?? (() => {})} loadPhoto={loadPhoto} making={making} />}
        {run && (
          <>
            <div className="k-page__item k-card">
              <div>
                <span className="k-page__kicker">Item</span>
                <p className="k-page__itemname">{run.item?.category ?? 'Not recognised'}</p>
              </div>
              {run.mode === 'mock' && <span className="k-tag k-tag--warning">stand-in AI: no model key on the server</span>}
              <button type="button" className="k-page__reset" onClick={onReset}>Start over</button>
            </div>
            {error && <p className="k-page__error" role="alert">{error}</p>}
            {waiting === 'answer' && run.question && <QuestionCard key={run.steps_used} question={run.question} step={run.steps_used} maxSteps={run.max_steps} onAnswer={onAnswer} busy={busy} />}
            {waiting === 'part_photo' && (
              <section className="k-card k-page__partphoto" aria-label="Photo of a part">
                <h2 className="k-title">The agent asks for a photo of one part</h2>
                {run.question && <p>{run.question}</p>}
                <PhotoDrop file={partPhoto} onChange={setPartPhoto} disabled={busy} />
                <div className="k-page__row">
                  <button type="button" className="k-page__reset" disabled={busy} onClick={() => onAnswer('I cannot take a photo of it')}>I cannot take a photo</button>
                  <button type="button" className="k-button" disabled={busy || !partPhoto} onClick={() => partPhoto && onPartPhoto(partPhoto)}>{busy ? 'Sending…' : 'Send the photo'}</button>
                </div>
              </section>
            )}
            {run.worth && <VerdictCard worth={run.worth} handover={run.handover} onUpcycle={onUpcycle} />}
            {run.worth?.fault_id && run.worth.inputs && onWhatIf && <PriceWhatIf key={run.agent_id} worth={run.worth} result={whatIf} onTry={onWhatIf} busy={busy} />}
            {waiting === 'unplugged' && <SafetyGate kind="unplugged" detail={run.question ?? undefined} onConfirm={onUnplug} />}
            {run.worth?.tier === 'diy_repair' && run.suggestion && <RepairSteps summary={run.suggestion.summary} steps={steps} links={run.suggestion.links} activeStep={step} onStep={setStep} />}
            {run.job_card && <JobCard card={run.job_card} />}
            {run.model && run.worth?.tier === 'diy_repair' && <PartsSheet title={`${run.model.category} · parts`} parts={run.model.links} activePart={activePart} />}
          </>
        )}
      </div>
      <aside className="k-page__side">
        <FlowDiagram title="Diagnosis" rows={diagnosisRows(run, busy)} />
        {run && <TraceList trace={run.trace} maxSteps={run.max_steps} running={busy} />}
        {run?.hook_log && <RuleLog entries={run.hook_log} />}
      </aside>
    </div>
  );
}
