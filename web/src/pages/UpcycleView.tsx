import { aiCostLine } from '../types';
import type { CheckResult, Concept, Handover, Inventory, LlmUsage, TokenPrice, UpcycleRun } from '../types';
import { FlowDiagram } from '../components/FlowDiagram';
import { upcycleRows, type UpcycleStage } from '../components/flows';
import { InventoryPicker } from '../components/InventoryPicker';
import { PreferenceForm } from '../components/PreferenceForm';
import { DesignSheet } from '../components/DesignSheet';
import { DesignCheck } from '../components/DesignCheck';
import { DesignReview } from '../components/DesignReview';
import { StabilityCheck } from '../components/StabilityCheck';
import { ConceptPanel } from '../components/ConceptPanel';
import { RecoveryList } from '../components/RecoveryList';
import { DesignModel3D } from '../components/DesignModel3D';
import { DesignViews } from '../components/DesignViews';
import { Make3DPanel, type Make3DProps } from '../components/Make3DPanel';
import { CostSheet } from '../components/CostSheet';
import './pages.css';

export type UpcycleProps = {
  handover: Handover | null; options: Inventory | null; inventoryNote?: string; inventory: Inventory;
  run: UpcycleRun | null; check: CheckResult | null; concept: Concept | null; approved?: boolean; busy?: boolean; error?: string | null;
  /** The Hi3D decision, shown once the design is accepted. */
  make3d?: Omit<Make3DProps, 'hasConcept' | 'busy'> | null;
  /** The accepted design is already kept in this browser. */
  saved?: boolean; onSave?: () => void; creditPrice?: string;
  /** ILMU calls and tokens the server recorded. */
  ai?: LlmUsage | null; tokenPrice?: TokenPrice;
  /** Whether this browser signed in to Hi3D with the user's own account. */
  ownAccount?: boolean;
  onInventory: (value: Inventory) => void; onStart: () => void; onAnswer: (answers: string[]) => void;
  onConcept: () => void; onRevise: (change: string) => void; onApprove: () => void; onBack: () => void;
};

/** The upcycle studio: stock check, questions, design, check, concept. It only shows what the backend returned. */
// The 3D drawing of the design that is on this page, saved as a picture on white paper. Null when there is no drawing (no WebGL).
function drawingOf(title: string): Promise<File | null> {
  const src = document.querySelector<HTMLCanvasElement>('.k-model3d__canvas');
  if (!src || src.dataset.webgl === 'none' || !src.width) return Promise.resolve(null);
  const out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
  const g = out.getContext('2d'); if (!g) return Promise.resolve(null);
  g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.drawImage(src, 0, 0);
  return new Promise(done => out.toBlob(b => done(b ? new File([b], `${title}.png`, { type: 'image/png' }) : null), 'image/png'));
}

export function UpcycleView(p: UpcycleProps) {
  const design = p.concept?.design ?? p.run?.design ?? null;
  const stage: UpcycleStage = p.approved ? 'approved' : p.concept ? 'concept' : design ? (p.check && !p.check.ok ? 'refused' : 'design') : p.run ? 'questions' : 'inventory';
  return (
    <div className="k-page">
      <div className="k-page__main">
        <div className="k-page__item k-card">
          <div>
            <span className="k-page__kicker">Upcycle studio</span>
            <p className="k-page__itemname">{p.handover ? p.handover.reason : 'Make something from the safe parts'}</p>
          </div>
          {p.run?.llm === 'mock' && <span className="k-tag k-tag--warning">stand-in designer: no model key on the server</span>}
          <button type="button" className="k-page__reset" onClick={p.onBack}>Back to the item</button>
        </div>
        {p.error && <p className="k-page__error" role="alert">{p.error}</p>}
        {stage === 'inventory' && (
          p.options ? (
            <>
              <InventoryPicker options={p.options} value={p.inventory} onChange={p.onInventory} note={p.inventoryNote} disabled={p.busy} />
              <div className="k-page__row k-page__row--end"><button type="button" className="k-button" disabled={p.busy} onClick={p.onStart}>{p.busy ? 'Starting…' : 'Start designing'}</button></div>
            </>
          ) : !p.error && <p className="k-card k-muted" aria-live="polite">Loading the stock list…</p>
        )}
        {stage === 'questions' && p.run && (p.run.questions.length > 0
          ? <PreferenceForm key={p.run.upcycle_id} questions={p.run.questions} onAnswer={p.onAnswer} busy={p.busy} />
          : <p className="k-card">{p.run.message ?? 'The agent returned no design and no question.'}</p>)}
        {p.concept && !p.approved && <ConceptPanel concept={p.concept} onRevise={p.onRevise} onApprove={p.onApprove} busy={p.busy} />}
        {p.approved && (
          <section className="k-card k-page__approved">
            <span className="k-stamp">Design accepted</span>
            <p>The build sheet below is your guide. There are no accounts: saving keeps it in this browser only.</p>
            <div className="k-page__row">
              <button type="button" className="k-page__reset" onClick={() => window.print()}>Print the build sheet</button>
              {p.onSave && <button type="button" className="k-page__reset" disabled={p.saved} onClick={p.onSave}>{p.saved ? 'Saved on this device' : 'Save this recipe on this device'}</button>}
            </div>
          </section>
        )}
        {p.approved && p.make3d && <Make3DPanel {...p.make3d} hasConcept={p.concept?.image.state === 'ready'} busy={p.busy} ownAccount={p.ownAccount} onUseDrawing={design ? () => void drawingOf(design.title).then(f => f && p.make3d!.onQuote(f)) : undefined} />}
        {p.approved && design && (
          <CostSheet creditPrice={p.creditPrice} product={design.title}
            jobs={p.make3d?.task && p.make3d.quote && p.make3d.task.state !== 'failed' ? [{ step: '3D model', task_id: p.make3d.task.task_id, credits: p.make3d.quote.credits }] : []}
            notRecorded={[aiCostLine(p.ai, p.tokenPrice), ...(p.concept?.image.state === 'ready' ? ['The concept picture (its price is not recorded)'] : [])]} />
        )}
        {design && <DesignModel3D key={design.id} design={design} />}
            {design && <DesignViews key={`views-${design.id}`} design={design} />}
        {design && <DesignSheet design={design} />}
        {design && p.check && <DesignCheck check={p.check} />}
        {design && p.check?.ok && <StabilityCheck result={design.stability} />}
        {design && p.check?.ok && design.source === 'ilmu' && <DesignReview review={design.review} />}
        {stage === 'design' && <div className="k-page__row k-page__row--end"><button type="button" className="k-button" disabled={p.busy || !p.check} onClick={p.onConcept}>{p.busy ? 'Working…' : 'Draw the concept'}</button></div>}
        {p.run && <RecoveryList items={p.run.recovery} />}
      </div>
      <aside className="k-page__side">
        <FlowDiagram title="Upcycling" rows={upcycleRows(stage, { checked: !!p.check?.ok, imageState: p.concept?.image.state, imageMessage: p.concept?.image.message, hi3d: p.make3d?.task ? (p.make3d.task.done ? (p.make3d.task.url ? 'done' : 'failed') : 'running') : 'none' })} />
      </aside>
    </div>
  );
}
