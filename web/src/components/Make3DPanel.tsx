import { useState } from 'react';
import type { Hi3dQuote, Hi3dTask, Hi3dUsage } from '../types';
import { PhotoDrop } from './PhotoDrop';
import { ModelViewer } from './ModelViewer';
import './Make3DPanel.css';

export type Make3DProps = {
  /** A concept picture exists and can be used as the source. */
  hasConcept: boolean; quote: Hi3dQuote | null; balance: number | null; task: Hi3dTask | null; usage: Hi3dUsage | null;
  busy?: boolean; error?: string | null;
  onQuote: (source: 'concept' | File) => void; onApprove: (credits: number) => void;
  /** Uses the drawing of the accepted design, already on the page, as the picture. Left out, the button is not shown. */
  onUseDrawing?: () => void;
  /** True when this browser signed in to Hi3D: jobs are paid from the user's own credits. False shows the way to connect. */
  ownAccount?: boolean;
};

/** The user's own decision to turn the crafted object into a 3D model with Hi3D. Nothing is spent until the quoted price is approved. */
export function Make3DPanel({ hasConcept, quote, balance, task, usage, busy = false, error, onQuote, onApprove, onUseDrawing, ownAccount }: Make3DProps) {
  const [photo, setPhoto] = useState<File | null>(null);
  const short = quote != null && balance != null && balance < quote.credits;
  return (
    <section className="k-make3d k-card" aria-label="Make a 3D model">
      <header className="k-make3d__head">
        <h2 className="k-title">Make it 3D</h2>
        <span className="k-make3d__by">Hi3D · picture to 3D model</span>
      </header>
      {error && <p className="k-make3d__error" role="alert">{error}</p>}
      {ownAccount === true && <p className="k-make3d__own">Connected to your Hi3D account. Jobs are paid from your own credits.</p>}
      {ownAccount === false && <p className="k-make3d__own">Not connected to a Hi3D account. You can see the price here; to make the model, <a href="#/settings">connect your Hi3D account in Settings</a> first.</p>}
      {!quote && !task && (
        <>
          <p>Turn the object into a 3D model you can turn around and keep. It is made from one picture. You do not need a photo: the drawing of the design you just accepted can be used as it is. A photo of what you built gives a truer model.</p>
          {onUseDrawing && <button type="button" className="k-button" disabled={busy} onClick={onUseDrawing}>{busy ? 'Asking…' : 'Use the drawing of this design'}</button>}
          <PhotoDrop file={photo} onChange={setPhoto} disabled={busy} label="Or a photo of what you built" />
          <div className="k-make3d__row">
            <button type="button" className="k-make3d__alt" disabled={busy || !hasConcept} onClick={() => onQuote('concept')}>{hasConcept ? 'Use the concept picture' : 'No concept picture to use'}</button>
            <button type="button" className="k-button" disabled={busy || !photo} onClick={() => photo && onQuote(photo)}>{busy ? 'Asking…' : 'Get the price for the photo'}</button>
          </div>
          <p className="k-muted">Getting the price is free and sends nothing to Hi3D.</p>
        </>
      )}
      {quote && !task && (
        <div className="k-make3d__quote">
          <p className="k-make3d__price"><span>{quote.credits}</span> Hi3D credits</p>
          <p className="k-muted">{quote.model} · {quote.resolution} · {quote.textured ? 'with texture' : 'shape only'} · GLB file</p>
          <p>{balance == null ? 'The balance could not be read.' : `Balance: ${balance} credits.`}</p>
          {short && <p className="k-make3d__error" role="alert">Not enough credits: {balance} left, {quote.credits} needed. {ownAccount ? 'Top up your Hi3D account, then try again.' : 'Top up the Hi3D account behind this server, then try again.'}</p>}
          <button type="button" className="k-button" disabled={busy || short || balance == null} onClick={() => onApprove(quote.credits)}>{busy ? 'Sending…' : `Spend ${quote.credits} credits and make it`}</button>
        </div>
      )}
      {task && !task.done && <p className="k-make3d__running" role="status">Hi3D is building the model. State: {task.state}. This takes a few minutes; the page checks by itself.</p>}
      {task?.done && task.url && <ModelViewer src={task.url} title="Your object in 3D" credit={`Hi3D job ${task.task_id}${task.credits_consumed != null ? ` · ${task.credits_consumed} credits` : ''}`} />}
      {task?.done && task.model_page && <p><a href={task.model_page} target="_blank" rel="noreferrer">Open this model on Hi3D</a></p>}
      {task?.done && !task.url && <p className="k-make3d__error" role="alert">Hi3D could not build the model{task.message ? `: ${task.message}` : '.'}</p>}
      {usage && (
        <footer className="k-make3d__usage">
          <span>Hi3D used by this project so far</span>
          <strong>{usage.totals.jobs} {usage.totals.jobs === 1 ? 'job' : 'jobs'} · {usage.totals.credits} credits</strong>
        </footer>
      )}
    </section>
  );
}
