import { useState } from 'react';
import type { OrgType } from '../types';
import { PhotoDrop } from './PhotoDrop';
import { SymptomField } from './SymptomField';
import { OrgTypeSelect } from './OrgTypeSelect';
import './StartForm.css';

export type StartInput = { text: string; photo: File | null; org_type: OrgType };

/** The first screen: a photo, a description, or both. Nothing is sent until the button is pressed. */
export function StartForm({ onSubmit, busy = false, error, initialText = '' }: { onSubmit: (input: StartInput) => void; busy?: boolean; error?: string | null; initialText?: string }) {
  const [text, setText] = useState(initialText);
  const [photo, setPhoto] = useState<File | null>(null);
  const [org, setOrg] = useState<OrgType>('household');
  const empty = !text.trim() && !photo;
  return (
    <form className="k-start k-card" aria-label="Job card" onSubmit={e => { e.preventDefault(); if (!empty && !busy) onSubmit({ text: text.trim(), photo, org_type: org }); }}>
      <header className="k-start__head">
        <h2 className="k-title">Job card</h2>
        <span className="k-start__no">Section A · the item</span>
      </header>
      <div className="k-start__grid">
        <PhotoDrop file={photo} onChange={setPhoto} disabled={busy} />
        <SymptomField value={text} onChange={setText} disabled={busy} />
      </div>
      <OrgTypeSelect value={org} onChange={setOrg} disabled={busy} />
      {error && <p className="k-start__error" role="alert">{error}</p>}
      <footer className="k-start__foot">
        <p className="k-muted">{empty ? 'Add a photo or a description to start.' : 'Your photo and text are sent to the Kitar3D server and its AI service.'}</p>
        <button type="submit" className="k-button" disabled={empty || busy}>{busy ? 'Checking…' : 'Check this item'}</button>
      </footer>
    </form>
  );
}
