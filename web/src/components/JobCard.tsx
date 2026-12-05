import type { JobCardData } from '../types';
import { words } from '../types';
import './JobCard.css';

/** What the agent hands to a repair shop when it cannot name the fault: the facts gathered, no guess. */
export function JobCard({ card }: { card: JobCardData }) {
  return (
    <article className="k-jobcard k-card" aria-label="Job card for a repair shop">
      <header className="k-jobcard__head">
        <h2 className="k-title">Job card for a repair shop</h2>
        <button type="button" className="k-jobcard__print" onClick={() => window.print()}>Print</button>
      </header>
      <p className="k-jobcard__reason">{card.reason}</p>
      <dl className="k-jobcard__facts">
        <dt>Item</dt><dd>{card.category ?? 'Not recognised'}</dd>
        <dt>Brand</dt><dd>{card.brand ?? 'Not known'}</dd>
        <dt>Model</dt><dd>{card.model ?? 'Not known'}</dd>
        <dt>Owner says</dt><dd>{card.symptom || 'Nothing written'}</dd>
      </dl>
      {card.answers.length > 0 && (
        <section>
          <h3 className="k-jobcard__sub">Asked and answered</h3>
          <dl className="k-jobcard__qa">
            {card.answers.map(a => <div key={a.question}><dt>{a.question}</dt><dd>{a.answer}</dd></div>)}
          </dl>
        </section>
      )}
      <p className="k-muted">{card.steps_used} steps taken: {card.tools_used.map(words).join(', ')}.</p>
    </article>
  );
}
