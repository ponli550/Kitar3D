import './DecisionBadge.css';

export type DecisionKind = 'ai' | 'code' | 'io';
const TEXT: Record<DecisionKind, string> = { ai: 'AI decides', code: 'Code decides', io: 'Input or output' };

/** Says who made a decision. The same three colours are used everywhere. */
export function DecisionBadge({ kind }: { kind: DecisionKind }) {
  return <span className={`k-decision k-decision--${kind}`}>{TEXT[kind]}</span>;
}
