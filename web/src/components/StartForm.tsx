import { useState } from 'react';
import type { OrgType } from '../types';
import { PhotoDrop } from './PhotoDrop';
import { SymptomField } from './SymptomField';
import { OrgTypeSelect } from './OrgTypeSelect';
import './StartForm.css';

export type StartInput = { text: string; photo: File | null; org_type: OrgType };

/** Ready-made descriptions for trying the page. Only the text is an example: the check that follows is the real one. */
export const EXAMPLE_CASES: { name: string; text: string }[] = [
  { name: 'Fan smells burnt', text: 'Kipas berdiri saya bau hangus dan berasap' },
  { name: 'Fan hums, will not spin', text: 'Kipas berdiri tak berpusing, ada bunyi hum' },
  { name: 'Microwave does not heat', text: 'Ketuhar gelombang mikro saya tidak panas lagi' },
];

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
      <div className="k-start__examples" role="group" aria-label="Example cases">
        <span className="k-start__no">Try an example</span>
        {EXAMPLE_CASES.map(c => <button key={c.name} type="button" className="k-start__example" disabled={busy} aria-pressed={text === c.text} onClick={() => setText(c.text)}>{c.name}</button>)}
        <p className="k-muted">An example fills in the description. The check itself is real: the AI asks its own questions and code decides the verdict.</p>
      </div>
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
