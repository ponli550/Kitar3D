import type { OrgType } from '../types';
import './OrgTypeSelect.css';

const OPTIONS: { value: OrgType; label: string; note: string }[] = [
  { value: 'household', label: 'Household', note: 'Your own item' },
  { value: 'company', label: 'Company', note: 'Written-off assets' },
  { value: 'government', label: 'Government', note: 'Disposal follows the government procedure' },
  { value: 'school', label: 'School', note: 'Disposal follows the government procedure' },
  { value: 'ngo', label: 'NGO', note: 'Donated or written-off items' },
];

/** Who owns the item. The backend changes the advice for organisations bound by a disposal procedure. */
export function OrgTypeSelect({ value, onChange, disabled = false }: { value: OrgType; onChange: (value: OrgType) => void; disabled?: boolean }) {
  return (
    <fieldset className="k-org" disabled={disabled}>
      <legend className="k-org__legend">Who owns it?</legend>
      <div className="k-org__options">
        {OPTIONS.map(o => (
          <label key={o.value} className="k-org__option">
            <input type="radio" name="org_type" value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span className="k-org__box">
              <span className="k-org__name">{o.label}</span>
              <span className="k-org__note">{o.note}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
