import { useEffect, useId, useState } from 'react';
import './PhotoDrop.css';

// The backend takes a 12 MB request. A photo grows by a third when sent as text, so 8 MB is the most that fits.
const MAX_MB = 8;

/** One photo of the item. The photo stays in the browser until the form is sent. */
export function PhotoDrop({ file, onChange, disabled = false, label = 'Photo of the item' }: { file: File | null; onChange: (file: File | null) => void; disabled?: boolean; label?: string }) {
  const id = useId();
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!file) { setUrl(null); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setProblem('That file is not a photo.'); return; }
    if (f.size > MAX_MB * 1024 * 1024) { setProblem(`The photo is larger than ${MAX_MB} MB.`); return; }
    setProblem(null); onChange(f);
  };
  return (
    <div className={`k-photo${file ? ' k-photo--filled' : ''}${over ? ' k-photo--over' : ''}`} onDragOver={e => { e.preventDefault(); if (!disabled) setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); if (!disabled) pick(e.dataTransfer.files[0]); }}>
      <span className="k-photo__corner" aria-hidden="true">Attach photo here</span>
      {url && file ? (
        <figure className="k-photo__preview">
          <img src={url} alt={`Your photo: ${file.name}`} />
          <figcaption>{file.name} · {(file.size / 1024).toFixed(0)} KB</figcaption>
          <button type="button" className="k-photo__remove" disabled={disabled} onClick={() => onChange(null)}>Remove photo</button>
        </figure>
      ) : (
        <>
          <label className="k-photo__label" htmlFor={id}>{label}</label>
          <p className="k-muted">Drop a photo here or choose one. Up to {MAX_MB} MB. Optional if you describe the item.</p>
          <input id={id} className="k-photo__input" type="file" accept="image/*" capture="environment" disabled={disabled} onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </>
      )}
      {problem && <p className="k-photo__problem" role="alert">{problem}</p>}
    </div>
  );
}
