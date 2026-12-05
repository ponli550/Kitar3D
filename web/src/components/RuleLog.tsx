import { useState } from 'react';
import type { RuleEntry } from '../types';
import './RuleLog.css';

const NAMES: Record<string, string> = {
  knownFaultsOnly: 'Only known faults', noHighVoltageTeardown: 'High-voltage devices are not opened', confidentItem: 'Item recognised with confidence',
  unplugFirst: 'Unplug before any step', templateLinksOnly: 'Links built by code only', sourcedNumbersOnly: 'Numbers need a source',
  patchAllowedFieldsOnly: 'AI may change only allowed fields', noBurningFlameRetardant: 'Flame-retardant plastic is not burned',
  neverRecommendBurnOrLandfill: 'Burning and landfill are never recommended', doNotOpenParts: 'Sealed parts are not opened',
  wipeDataFirst: 'Wipe the drive first', repairWorthIt: 'Repair must be worth it',
};

/** What each rule did to the answer. Rules that changed something are shown first; the rest are behind a button. */
export function RuleLog({ entries }: { entries: RuleEntry[] }) {
  const [all, setAll] = useState(false);
  const acted = entries.filter(e => e.decision !== 'approve');
  const passed = entries.length - acted.length;
  const shown = all ? entries : acted;
  return (
    <section className="k-rules k-card" aria-label="Rule log">
      <h2 className="k-title">Rules in code</h2>
      <p className="k-muted">{entries.length === 0 ? 'No rules have run yet.' : `${acted.length} of ${entries.length} rules changed or stopped the answer.`}</p>
      <ul className="k-rules__list">
        {shown.map(e => (
          <li key={e.rule} className={`k-rules__item k-rules__item--${e.decision}`}>
            <span className="k-rules__decision">{e.decision}</span>
            <span className="k-rules__name">{NAMES[e.rule] ?? e.rule}</span>
            {e.reason !== 'ok' && <p className="k-rules__reason">{e.reason}</p>}
          </li>
        ))}
      </ul>
      {passed > 0 && (
        <button type="button" className="k-rules__toggle" aria-expanded={all} onClick={() => setAll(v => !v)}>
          {all ? 'Hide rules that passed' : `Show the ${passed} rules that passed`}
        </button>
      )}
    </section>
  );
}
