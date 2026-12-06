import { DecisionBadge, type DecisionKind } from './DecisionBadge';
import './FlowDiagram.css';

/** off: the step cannot run on this site (no service connected). It is not a failure of the user's item. */
export type FlowState = 'idle' | 'running' | 'done' | 'denied' | 'skipped' | 'off';
export type FlowNode = { id: string; label: string; detail?: string; kind: DecisionKind; state?: FlowState; tools?: string[]; result?: string };

const STATE_TEXT: Record<FlowState, string> = { idle: 'not started', running: 'running', done: 'done', denied: 'stopped', skipped: 'not reached', off: 'not available here' };

/** The run as a diagram: rows from top to bottom, branches side by side within a row. */
export function FlowDiagram({ title, rows }: { title: string; rows: FlowNode[][] }) {
  return (
    <section className="k-flow" aria-label={title}>
      <h2 className="k-title">{title}</h2>
      <ol className="k-flow__rows">
        {rows.map((row, i) => (
          <li key={i} className="k-flow__row">
            {row.map(n => {
              const state = n.state ?? 'idle';
              return (
                <article key={n.id} className={`k-flow__node k-flow__node--${n.kind} k-flow__node--${state}`}>
                  <h3 className="k-flow__label">{n.label}</h3>
                  {n.detail && <p className="k-flow__detail">{n.detail}</p>}
                  {n.tools && <ul className="k-flow__tools">{n.tools.map(t => <li key={t}>{t}</li>)}</ul>}
                  {n.result && <p className="k-flow__result">{n.result}</p>}
                  <span className="k-flow__state">{STATE_TEXT[state]}</span>
                </article>
              );
            })}
          </li>
        ))}
      </ol>
      <footer className="k-flow__legend">
        <DecisionBadge kind="ai" /> <DecisionBadge kind="code" /> <DecisionBadge kind="io" />
      </footer>
    </section>
  );
}
