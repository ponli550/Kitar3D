import type { TraceEntry } from '../types';
import { words } from '../types';
import './TraceList.css';

// One short line for what a tool returned. Anything not listed here is left out rather than paraphrased.
function resultLine(t: TraceEntry): string | null {
  const r = t.result as Record<string, unknown> | string | null | undefined;
  if (r == null) return null;
  if (typeof r === 'string') return r;
  if (t.tool === 'identify_appliance' && typeof r.category === 'string') return `Item: ${r.category}${typeof r.confidence === 'number' ? ` (confidence ${Math.round(r.confidence * 100)}%)` : ''}`;
  for (const k of ['summary', 'question', 'reason', 'message', 'fault_id', 'answer']) if (typeof r[k] === 'string') return k === 'fault_id' ? `Fault: ${words(r[k] as string)}` : (r[k] as string);
  return null;
}

/** Every step the agent took, in order: the tool it picked, why, and what the rules in code did with it. */
export function TraceList({ trace, maxSteps, running = false }: { trace: TraceEntry[]; maxSteps?: number; running?: boolean }) {
  return (
    <section className="k-trace k-card" aria-label="Agent trace">
      <header className="k-trace__head">
        <h2 className="k-title">Work log</h2>
        {maxSteps != null && <span className="k-trace__count">{trace.length} of at most {maxSteps} steps</span>}
      </header>
      {trace.length === 0 && !running && <p className="k-muted">The agent has not taken a step yet.</p>}
      <ol className="k-trace__list">
        {trace.map(t => {
          const line = resultLine(t);
          return (
            <li key={t.n} className={`k-trace__step${t.by_user ? ' k-trace__step--user' : ''}`}>
              <div className="k-trace__top">
                <span className="k-trace__tool">{words(t.tool)}</span>
                <span className="k-trace__who">{t.by_user ? 'you' : 'agent chose'}</span>
                {t.ms != null && <span className="k-trace__ms">{t.ms} ms</span>}
              </div>
              {t.why && <p className="k-trace__why">{t.why}</p>}
              {line && <p className="k-trace__result">{line}</p>}
              {(t.rule_decisions ?? []).map(d => (
                <p key={d.rule} className={`k-trace__rule k-trace__rule--${d.decision}`}><span className="k-trace__decision">rule · {d.decision}</span> {d.reason}</p>
              ))}
            </li>
          );
        })}
        {running && <li className="k-trace__step k-trace__step--running" aria-live="polite">Working on the next step…</li>}
      </ol>
    </section>
  );
}
