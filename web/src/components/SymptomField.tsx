import { useId } from 'react';
import './SymptomField.css';

const MAX = 2000; // the backend cuts the text at this length

/** What is wrong, in the user's own words. Malay or English. */
export function SymptomField({ value, onChange, disabled = false }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="k-symptom">
      <label className="k-symptom__label" htmlFor={id}>What is it, and what is wrong with it?</label>
      <p className="k-muted" id={`${id}-hint`}>Bahasa Melayu or English. Say what the item is and what happens when you switch it on.</p>
      <textarea id={id} className="k-symptom__input" rows={4} maxLength={MAX} value={value} disabled={disabled} aria-describedby={`${id}-hint`} onChange={e => onChange(e.target.value)} />
      <span className="k-symptom__count">{value.length} / {MAX}</span>
    </div>
  );
}
