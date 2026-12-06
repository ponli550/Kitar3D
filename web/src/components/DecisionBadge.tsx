import './DecisionBadge.css';

export type DecisionKind = 'ai' | 'code' | 'io';
const TEXT: Record<DecisionKind, string> = { ai: 'AI decides', code: 'Code decides', io: 'Input or output' };

/** Says who made a decision. The same three colours are used everywhere. */
/** `label` replaces the usual words when the usual ones would overstate it, e.g. an AI opinion that decides nothing. */
export function DecisionBadge({ kind, label }: { kind: DecisionKind; label?: string }) {
  return <span className={`k-decision k-decision--${kind}`}>{label ?? TEXT[kind]}</span>;
}
