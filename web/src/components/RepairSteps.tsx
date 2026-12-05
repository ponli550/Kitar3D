import type { RepairStep, Link } from '../types';
import { words } from '../types';
import './RepairSteps.css';

/** The teardown steps for an approved repair. Steps come from the device file; links are built by code. */
export function RepairSteps({ summary, steps, links = [], activeStep, onStep }: { summary?: string; steps: RepairStep[]; links?: Link[]; activeStep?: number; onStep?: (n: number) => void }) {
  return (
    <section className="k-steps k-card" aria-label="Repair steps">
      <h2 className="k-title">Repair steps</h2>
      {summary && <p className="k-steps__summary">{summary}</p>}
      {steps.length === 0 ? <p className="k-muted">No step is shown yet.</p> : (
        <ol className="k-steps__list">
          {steps.map(s => (
            <li key={s.n} className={`k-steps__step${activeStep === s.n ? ' k-steps__step--active' : ''}`}>
              <button type="button" className="k-steps__button" aria-pressed={activeStep === s.n} onClick={() => onStep?.(s.n)}>
                <span className="k-steps__text">{s.text}</span>
                <span className="k-steps__meta">
                  {s.part && <span className="k-tag">{words(s.part)}</span>}
                  {s.tool && <span className="k-tag">tool: {s.tool}</span>}
                  {s.fastener && <span className="k-tag">{s.fastener}</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {links.length > 0 && (
        <footer className="k-steps__links">
          <span className="k-steps__linkhead">Find the part or help</span>
          {links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}
        </footer>
      )}
    </section>
  );
}
