import type { DesignReviewResult, ReviewScore } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './DesignReview.css';

const LABEL: Record<ReviewScore, string> = { usefulness: 'Useful', fits_intention: 'What you asked for', size_fit: 'Sizes fit', stability: 'Stands up', buildable: 'Can be built' };
const ORDER: ReviewScore[] = ['usefulness', 'fits_intention', 'size_fit', 'stability', 'buildable'];

/**
 * The AI reviewer's opinion of a design that already passed the code check: what it was given, its five scores, and the
 * problems it named. It is an opinion. It cannot change the code check, and code only uses it to ask for one redraft.
 */
export function DesignReview({ review }: { review: DesignReviewResult | null | undefined }) {
  if (!review) return (
    <section className="k-review k-card" aria-label="AI review of the design">
      <header className="k-review__head"><h3>AI review</h3><DecisionBadge kind="ai" label="AI opinion" /></header>
      <p>This design was not reviewed. Only the safety checks in code were run; nothing has judged whether it is useful, the right size or stable.</p>
    </section>
  );
  const open = review.verdict === 'revise';
  return (
    <section className={`k-review k-card${open ? ' k-review--open' : ''}`} aria-label="AI review of the design">
      <header className="k-review__head"><h3>AI review</h3><DecisionBadge kind="ai" label="AI opinion" /></header>
      <p className="k-review__verdict">{open ? `The reviewer still sees ${review.problems.length === 1 ? 'a problem' : 'problems'} with this design.` : 'The reviewer found no serious problem.'}</p>
      {review.summary && <p>{review.summary}</p>}
      <ul className="k-review__scores">
        {ORDER.map(k => {
          const n = review.scores[k];
          return (
            <li key={k} className={n != null && review.low.includes(k) ? 'k-review__score k-review__score--low' : 'k-review__score'}>
              <span className="k-review__num">{n == null ? 'n/a' : `${n}/5`}</span> {LABEL[k]}{n == null && <span className="k-muted"> {k === 'stability' ? '(computed by code, see Stability)' : '(you did not say what you wanted)'}</span>}
            </li>
          );
        })}
      </ul>
      {review.problems.length > 0 && (
        <ul className="k-review__problems">
          {review.problems.map(p => <li key={p.about + p.text}><strong>{LABEL[p.about]}.</strong> {p.text}{p.fix && <> <span className="k-review__fix">Its suggestion: {p.fix}</span></>}</li>)}
        </ul>
      )}
      <p className="k-muted">
        The reviewer was given the code check's result, this design, the part sizes from the device file, your materials and tools, and {review.stated ? 'what you asked for' : 'the fact that you stated no wish'}.
        {review.redrafts > 0 ? ` A low score sent the design back to the designer ${review.redrafts === 1 ? 'once' : `${review.redrafts} times`}; every redraft passed the code check again${review.kept ? `, and the best-scoring version is shown (${review.kept})` : ''}.` : ''}
        {' '}This is one AI's opinion of another AI's design. Nothing was measured or built, its suggestions are not checked, and it cannot change the code check above.
      </p>
    </section>
  );
}
