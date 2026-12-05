import type { CheckResult } from '../types';
import { words } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './DesignCheck.css';

/** The check in code on a design: owned items only, no electrical parts, no sealed parts opened. */
export function DesignCheck({ check }: { check: CheckResult }) {
  return (
    <section className={`k-check k-card k-check--${check.ok ? 'ok' : 'refused'}`} aria-label="Design check">
      <header className="k-check__head">
        <span className="k-stamp k-check__stamp">{check.ok ? 'Design passed' : 'Design refused'}</span>
        <DecisionBadge kind="code" />
      </header>
      {!check.ok && (
        <div className="k-check__reasons" role="alert">
          <ul>{check.reasons.map(r => <li key={r.rule + r.item}>{r.reason}</li>)}</ul>
        </div>
      )}
      <ul className="k-check__log">
        {check.log.map(l => (
          <li key={l.rule} className={`k-check__rule k-check__rule--${l.decision}`}>
            <span className="k-check__decision">{l.decision}</span> {words(l.rule)}
          </li>
        ))}
      </ul>
    </section>
  );
}
