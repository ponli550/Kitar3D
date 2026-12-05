import type { Option } from '../types';
import { Figure } from './Figure';
import { DecisionBadge } from './DecisionBadge';
import './OptionCard.css';

/** One option for a device that is not worth fixing, with every figure the backend worked out for it. */
export function OptionCard({ option, note }: { option: Option; note?: string }) {
  return (
    <article className="k-option k-card">
      <header className="k-option__head">
        <h2 className="k-title">{option.label}</h2>
        <DecisionBadge kind="code" />
      </header>
      {option.recipes && <p className="k-muted">{option.recipes.length === 0 ? 'No recipe is allowed for this device.' : `${option.recipes.length} recipes fit this device.`}</p>}
      <div className="k-option__figures">{option.numbers.map(n => <Figure key={n.id} figure={n} />)}</div>
      {note && <p className="k-option__note">{note}</p>}
    </article>
  );
}
