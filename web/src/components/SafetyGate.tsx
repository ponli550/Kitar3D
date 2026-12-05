import { useState } from 'react';
import './SafetyGate.css';

export type GateKind = 'unplugged' | 'data_wiped' | 'do_not_open' | 'high_voltage';
const COPY: Record<GateKind, { title: string; body: string; confirm?: string }> = {
  unplugged: { title: 'Unplug it first', body: 'No step is shown until the plug is out of the wall socket.', confirm: 'The plug is out of the socket' },
  data_wiped: { title: 'Wipe the drive first', body: 'The storage drive is held back from sale and upcycling until it has been wiped.', confirm: 'The drive has been wiped' },
  do_not_open: { title: 'This part must not be opened', body: 'Battery packs, chargers and power supplies stay sealed. They are sold or recovered whole.' },
  high_voltage: { title: 'This device is never opened', body: 'It holds a dangerous charge after unplugging. The whole unit goes to licensed recovery.' },
};

/** A safety stop. Two kinds can be confirmed by the user; two cannot be passed at all. */
export function SafetyGate({ kind, detail, confirmed = false, onConfirm }: { kind: GateKind; detail?: string; confirmed?: boolean; onConfirm?: (kind: GateKind) => void }) {
  const [ticked, setTicked] = useState(false);
  const c = COPY[kind];
  const hard = !c.confirm;
  return (
    <section className={`k-gate k-gate--${hard ? 'hard' : 'soft'}${confirmed ? ' k-gate--confirmed' : ''}`} role="alert">
      <h2 className="k-gate__title">{c.title}</h2>
      <p className="k-gate__body">{detail ?? c.body}</p>
      {c.confirm && (confirmed ? <p className="k-gate__done">Confirmed: {c.confirm.toLowerCase()}.</p> : (
        <div className="k-gate__confirm">
          <label className="k-gate__check">
            <input type="checkbox" checked={ticked} onChange={e => setTicked(e.target.checked)} /> {c.confirm}
          </label>
          <button type="button" className="k-button" disabled={!ticked} onClick={() => onConfirm?.(kind)}>Continue</button>
        </div>
      ))}
    </section>
  );
}
