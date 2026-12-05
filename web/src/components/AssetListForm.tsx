import { useId, useState } from 'react';
import type { OrgType } from '../types';
import { OrgTypeSelect } from './OrgTypeSelect';
import './AssetListForm.css';

/** A list of written-off assets as CSV: pasted or read from a file. Rows are matched by name in code, with no AI. */
export function AssetListForm({ onSubmit, busy = false, error, initialCsv = '' }: { onSubmit: (input: { csv: string; org_type: OrgType }) => void; busy?: boolean; error?: string | null; initialCsv?: string }) {
  const id = useId();
  const [csv, setCsv] = useState(initialCsv);
  const [org, setOrg] = useState<OrgType>('government');
  const rows = csv.split(/\r?\n/).filter(l => l.trim()).length;
  return (
    <form className="k-assets k-card" aria-label="Asset list" onSubmit={e => { e.preventDefault(); if (rows >= 2 && !busy) onSubmit({ csv, org_type: org }); }}>
      <header className="k-assets__head">
        <h2 className="k-title">Asset list</h2>
        <span className="k-assets__no">Written-off devices · CSV</span>
      </header>
      <label className="k-assets__label" htmlFor={id}>Paste the list, or choose a CSV file</label>
      <p className="k-muted" id={`${id}-hint`}>One header row. A column named <code>jenis</code>, <code>category</code>, <code>description</code> or <code>aset</code> is needed. <code>kuantiti</code> / <code>quantity</code> and <code>no siri</code> / <code>asset_id</code> are optional.</p>
      <textarea id={id} className="k-assets__input" rows={8} value={csv} disabled={busy} spellCheck={false} aria-describedby={`${id}-hint`} onChange={e => setCsv(e.target.value)} />
      <div className="k-assets__file">
        <label htmlFor={`${id}-file`}>CSV file</label>
        <input id={`${id}-file`} type="file" accept=".csv,text/csv,text/plain" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); e.target.value = ''; }} />
        <span className="k-assets__rows">{rows === 0 ? 'no rows yet' : `${Math.max(0, rows - 1)} rows after the header`}</span>
      </div>
      <OrgTypeSelect value={org} onChange={setOrg} disabled={busy} />
      {error && <p className="k-assets__error" role="alert">{error}</p>}
      <footer className="k-assets__foot"><button type="submit" className="k-button" disabled={rows < 2 || busy}>{busy ? 'Working…' : 'Make the report'}</button></footer>
    </form>
  );
}
