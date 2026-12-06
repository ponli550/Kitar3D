import { useEffect, useState } from 'react';
import './SmallScreenNotice.css';

const NARROW = '(max-width: 899px)';

/** Kitar3D is laid out for a laptop screen for now. On a narrow screen it says so first, and lets the visitor carry on if they choose. */
export function SmallScreenNotice({ narrow }: { /** Set in stories. Left out, the screen width decides. */ narrow?: boolean }) {
  const [small, setSmall] = useState(() => narrow ?? window.matchMedia(NARROW).matches);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (narrow !== undefined) return;
    const mq = window.matchMedia(NARROW);
    const on = () => setSmall(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [narrow]);
  if (!small || dismissed) return null;
  return (
    <div className="k-small" role="dialog" aria-modal="true" aria-labelledby="k-small-title">
      <div className="k-small__card">
        <span className="k-stamp">Laptop screen needed</span>
        <h2 id="k-small-title" className="k-small__title">Please open Kitar3D on a laptop</h2>
        <p>The job card, the parts diagrams and the 3D views are laid out for a wide screen. A phone layout is not built yet.</p>
        <button type="button" className="k-small__go" onClick={() => setDismissed(true)}>Continue on this screen anyway</button>
      </div>
    </div>
  );
}
