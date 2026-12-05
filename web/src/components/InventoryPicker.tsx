import { useId, useState } from 'react';
import type { Inventory } from '../types';
import './InventoryPicker.css';

type Group = keyof Inventory;
const TITLE: Record<Group, string> = { materials: 'Materials at home', tools: 'Tools you have' };

/** What the user owns. The design may use only what is ticked here; the check in code enforces it. */
export function InventoryPicker({ options, value, onChange, note, disabled = false }: { options: Inventory; value: Inventory; onChange: (value: Inventory) => void; note?: string; disabled?: boolean }) {
  const id = useId();
  const [own, setOwn] = useState<Record<Group, string>>({ materials: '', tools: '' });
  const toggle = (g: Group, name: string) => onChange({ ...value, [g]: value[g].includes(name) ? value[g].filter(x => x !== name) : [...value[g], name] });
  const add = (g: Group) => {
    const name = own[g].trim().toLowerCase();
    if (name && !value[g].includes(name)) onChange({ ...value, [g]: [...value[g], name] });
    setOwn({ ...own, [g]: '' });
  };
  return (
    <section className="k-inventory k-card" aria-label="Your inventory">
      <h2 className="k-title">Stock check</h2>
      {note && <p className="k-muted">{note}</p>}
      <div className="k-inventory__groups">
        {(['materials', 'tools'] as Group[]).map(g => {
          const all = [...options[g], ...value[g].filter(x => !options[g].includes(x))];
          return (
            <fieldset key={g} className="k-inventory__group" disabled={disabled}>
              <legend>{TITLE[g]} <span className="k-inventory__count">{value[g].length} ticked</span></legend>
              <ul className="k-inventory__list">
                {all.map(name => (
                  <li key={name}><label><input type="checkbox" checked={value[g].includes(name)} onChange={() => toggle(g, name)} /> {name}</label></li>
                ))}
              </ul>
              <div className="k-inventory__add">
                <label htmlFor={`${id}-${g}`}>Add your own</label>
                <input id={`${id}-${g}`} type="text" value={own[g]} maxLength={60} onChange={e => setOwn({ ...own, [g]: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(g); } }} />
                <button type="button" onClick={() => add(g)} disabled={!own[g].trim()}>Add</button>
              </div>
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
