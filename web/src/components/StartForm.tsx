import { useRef, useState } from 'react';
import type { OrgType } from '../types';
import { PhotoDrop } from './PhotoDrop';
import { SymptomField } from './SymptomField';
import { OrgTypeSelect } from './OrgTypeSelect';
import './StartForm.css';

export type StartInput = { text: string; photo: File | null; org_type: OrgType };

/** Ready-made cases for trying the page. The text and the photo are examples: the check that follows is the real one.
    The photos are real photos of ordinary appliances from Wikimedia Commons, in the public domain; they do not show the fault. */
export const EXAMPLE_CASES: { name: string; text: string; photo: { src: string; file: string; by: string } }[] = [
  { name: 'Fan smells burnt', text: 'Kipas berdiri saya: motor terbakar hangus dan berasap, gegelung motor hitam, aci tidak boleh dipusing dengan tangan', photo: { src: '/examples/fan-white.jpg', file: 'example-standing-fan.jpg', by: 'Ben plc' } },
  { name: 'Fan hums, will not spin', text: 'Kipas berdiri tak berpusing, ada bunyi hum', photo: { src: '/examples/fan-room.jpg', file: 'example-standing-fan-2.jpg', by: 'Ryomaandres' } },
  { name: 'Microwave does not heat', text: 'Ketuhar gelombang mikro saya tidak panas lagi', photo: { src: '/examples/microwave.jpg', file: 'example-microwave.jpg', by: 'Wrightmt' } },
];

/** The first screen: a photo, a description, or both. Nothing is sent until the button is pressed. */
export function StartForm({ onSubmit, busy = false, error, initialText = '', loadPhoto }: { onSubmit: (input: StartInput) => void; busy?: boolean; error?: string | null; initialText?: string;
  /** Turns an example's picture address into a file, as if the user had chosen it. Left out, an example fills in the text only. */
  loadPhoto?: (src: string, name: string) => Promise<File> }) {
  const [text, setText] = useState(initialText);
  const [photo, setPhoto] = useState<File | null>(null);
  const [org, setOrg] = useState<OrgType>('household');
  const empty = !text.trim() && !photo;
  const asked = useRef(0);
  const choose = (c: (typeof EXAMPLE_CASES)[number]) => {
    setText(c.text);
    if (!loadPhoto) return;
    const mine = ++asked.current;
    // A slow picture must not replace a later choice, and a picture that fails leaves the text in place.
    loadPhoto(c.photo.src, c.photo.file).then(f => { if (asked.current === mine) setPhoto(f); }, () => { if (asked.current === mine) setPhoto(null); });
  };
  return (
    <form className="k-start k-card" aria-label="Job card" onSubmit={e => { e.preventDefault(); if (!empty && !busy) onSubmit({ text: text.trim(), photo, org_type: org }); }}>
      <header className="k-start__head">
        <h2 className="k-title">Job card</h2>
        <span className="k-start__no">Section A · the item</span>
      </header>
      <div className="k-start__examples" role="group" aria-label="Example cases">
        <span className="k-start__no">Try an example</span>
        {EXAMPLE_CASES.map(c => (
          <button key={c.name} type="button" className="k-start__example" disabled={busy} aria-pressed={text === c.text} onClick={() => choose(c)}>
            <img className="k-start__thumb" src={c.photo.src} alt="" />
            <span>{c.name}</span>
          </button>
        ))}
        <p className="k-muted">An example fills in the description and attaches an example photo. The check itself is real: the AI reads them, asks its own questions, and code decides the verdict.</p>
        <p className="k-muted">Example photos: real photos of ordinary appliances from Wikimedia Commons, public domain ({EXAMPLE_CASES.map(c => c.photo.by).join(', ')}). They do not show the fault.</p>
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
