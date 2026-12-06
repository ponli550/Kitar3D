import { useEffect, useId, useRef, useState } from 'react';
import type { Combined, CombineMaking, Hi3dTask, Making } from '../types';
import { ModelViewer } from './ModelViewer';
import { DecisionBadge } from './DecisionBadge';
import './CombinePanel.css';

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 6;

/** Six real photos of ordinary appliances from Wikimedia Commons, public domain or CC0. One is a microwave, which code refuses. */
export const EXAMPLE_SET: { src: string; file: string; by: string }[] = [
  { src: '/examples/fan-white.jpg', file: 'example-standing-fan.jpg', by: 'Ben plc' },
  { src: '/examples/kettle.jpg', file: 'example-kettle.jpg', by: 'Rafa' },
  { src: '/examples/keyboard.jpg', file: 'example-keyboard.jpg', by: 'Samiknoov' },
  { src: '/examples/radio.jpg', file: 'example-radio.jpg', by: 'ブルーノ・プラス' },
  { src: '/examples/rice-cooker.jpg', file: 'example-rice-cooker.jpg', by: 'Bhaskaranaidu' },
  { src: '/examples/microwave.jpg', file: 'example-microwave.jpg', by: 'Wrightmt' },
];

const STATE_LABEL = { allowed: 'May be used', refused: 'Refused', not_recognised: 'Left out', not_read: 'Not read' } as const;

/**
 * Several items, one idea. The owner adds photos of two to six broken items; the AI names each, code decides which may be
 * used, the AI invents things that join them, and code checks every idea. The photos stay in the browser until sent.
 */
const building = (t: Hi3dTask | null) => !!t && !t.done;

/** One chosen idea being made: price, then picture, then price, then 3D model. Every paid step waits for the user. */
function MakeSteps({ making, busy }: { making: Omit<Making<never>, 'onMake'>; busy: boolean }) {
  const m = making.make!;
  const failed = [m.picture, m.model].find(t => t?.done && t.state !== 'success');
  return (
    <section className="k-combine__make" aria-label="Making this idea">
      <div className="k-combine__sub"><h5>Make this one</h5><button type="button" className="k-combine__reset" onClick={making.onClose}>Close</button></div>
      {!m.picture && (m.pictureQuote
        ? <p>A concept picture costs <strong>{m.pictureQuote.credits} of your own Hi3D credits</strong> ({m.pictureQuote.model}). <button type="button" className="k-button" disabled={busy} onClick={making.onSpend}>Spend {m.pictureQuote.credits} credits on the picture</button></p>
        : <p role="status">Asking Hi3D for the price of a picture…</p>)}
      {building(m.picture) && <p role="status">Hi3D is drawing the picture: {m.picture!.state}. This takes about a minute.</p>}
      {m.picture?.done && m.picture.url && (
        <figure className="k-combine__picture">
          <img src={m.picture.url} alt={`Concept picture of ${m.title}, made by Hi3D`} />
          <figcaption className="k-muted">Concept picture made by Hi3D from this idea's text. It is not a checked design: it can show an arrangement that would not stand up.</figcaption>
        </figure>
      )}
      {m.picture?.done && m.picture.url && !m.model && (m.modelQuote
        ? <p>A 3D model of this picture costs <strong>{m.modelQuote.credits} of your own Hi3D credits</strong>. <button type="button" className="k-button" disabled={busy} onClick={making.onSpend}>Spend {m.modelQuote.credits} credits on the 3D model</button></p>
        : <p><button type="button" className="k-button" disabled={busy} onClick={making.onModelPrice}>{busy ? 'Asking…' : 'Get the price for a 3D model'}</button></p>)}
      {building(m.model) && <p role="status">Hi3D is building the 3D model: {m.model!.state}. This takes a few minutes; you can leave this open.</p>}
      {m.model?.done && m.model.url && (
        <>
          <ModelViewer src={m.model.url} title={`3D model of ${m.title}`} credit="3D model made by Hi3D from the concept picture" />
          {m.model.model_page && <p><a href={m.model.model_page} target="_blank" rel="noreferrer">Open this model on Hi3D</a></p>}
        </>
      )}
      {failed && <p className="k-combine__problem" role="alert">Hi3D could not finish this{failed.message ? `: ${failed.message}` : '.'}</p>}
    </section>
  );
}

/** Under one idea: the button that starts making it, the steps once it is chosen, or the way to sign in to Hi3D. */
export function MakeIdea<I extends { title: string }>({ making, idea, busy = false }: { making: Making<I>; idea: I; busy?: boolean }) {
  if (making.make?.title === idea.title) return <MakeSteps making={making} busy={busy} />;
  if (!making.ownAccount) return <p className="k-muted">To see this as a picture and a 3D model, <a href="#/settings">connect your own Hi3D account in Settings</a>. It is paid from your Hi3D credits, and you approve each price first.</p>;
  return <p><button type="button" className="k-combine__example" disabled={busy || (!!making.make && (building(making.make.picture) || building(making.make.model)))} aria-label={`Make this one: picture, then 3D (${idea.title})`} onClick={() => making.onMake(idea)}>Make this one: picture, then 3D</button></p>;
}

export function CombinePanel({ result = null, busy = false, error, onCombine, onImprove, onClear, loadPhoto, making }: {
  result?: Combined | null; busy?: boolean; error?: string | null;
  onCombine: (photos: File[]) => void;
  /** Asks for a second AI look at the ideas shown. Left out, the button is not shown. */
  onImprove?: () => void;
  onClear: () => void;
  /** Turns an example's picture address into a file. Left out, there is no example set. */
  loadPhoto?: (src: string, name: string) => Promise<File>;
  /** Making a chosen idea with the user's own Hi3D account. Left out, ideas have no "Make this one". */
  making?: CombineMaking;
}) {
  const id = useId();
  const [photos, setPhotos] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const asked = useRef(0);
  useEffect(() => {
    const made = photos.map(f => URL.createObjectURL(f));
    setUrls(made);
    return () => made.forEach(u => URL.revokeObjectURL(u));
  }, [photos]);
  const add = (list: File[]) => {
    const images = list.filter(f => f.type.startsWith('image/'));
    const room = MAX_PHOTOS - photos.length;
    setProblem(images.length < list.length ? 'Some files were not photos and were left out.' : images.length > room ? `Only ${MAX_PHOTOS} photos fit. The rest were left out.` : null);
    setPhotos(p => [...p, ...images].slice(0, MAX_PHOTOS));
  };
  const example = () => {
    if (!loadPhoto) return;
    const mine = ++asked.current;
    Promise.all(EXAMPLE_SET.map(e => loadPhoto(e.src, e.file))).then(files => { if (asked.current === mine) { setProblem(null); setPhotos(files); } }, () => { if (asked.current === mine) setProblem('The example photos could not be loaded.'); });
  };
  const clear = () => { asked.current++; setPhotos([]); setProblem(null); onClear(); };
  const allowed = result?.items.filter(x => x.state === 'allowed') ?? [];
  return (
    <section className="k-combine k-card" aria-label="Several items, one idea">
      <header className="k-combine__head">
        <h2 className="k-title">Several items, one idea</h2>
        <span className="k-combine__no">Section B · {MIN_PHOTOS} to {MAX_PHOTOS} photos</span>
      </header>
      <p className="k-combine__lead">Have more than one broken item? Add a photo of each. The AI names them and invents things that join them into one. Code decides which items may be used and checks every idea.</p>

      {!result && (
        <>
          <div className="k-combine__add">
            <label className="k-combine__label" htmlFor={id}>Add photos of the items</label>
            <input id={id} className="k-combine__input" type="file" accept="image/*" multiple disabled={busy || photos.length >= MAX_PHOTOS} onChange={e => { add([...(e.target.files ?? [])]); e.target.value = ''; }} />
            {loadPhoto && <button type="button" className="k-combine__example" disabled={busy} onClick={example}>Try {EXAMPLE_SET.length} example photos</button>}
          </div>
          {loadPhoto && <p className="k-muted">Example photos: real photos of ordinary appliances from Wikimedia Commons, public domain or CC0 ({EXAMPLE_SET.map(e => e.by).join(', ')}).</p>}
          {photos.length > 0 && (
            <ol className="k-combine__photos" aria-label="Photos added">
              {photos.map((f, i) => (
                <li key={`${f.name}-${i}`} className="k-combine__photo">
                  <span className="k-combine__n">{i + 1}</span>
                  {urls[i] && <img src={urls[i]} alt={`Photo ${i + 1}: ${f.name}`} />}
                  <button type="button" disabled={busy} aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(p => p.filter((_, j) => j !== i))}>Remove</button>
                </li>
              ))}
            </ol>
          )}
          {problem && <p className="k-combine__problem" role="alert">{problem}</p>}
          {error && <p className="k-combine__problem" role="alert">{error}</p>}
          <footer className="k-combine__foot">
            <p className="k-muted">{photos.length < MIN_PHOTOS ? `Add at least ${MIN_PHOTOS} photos. ${photos.length} added.` : `${photos.length} photos. They are made smaller in the browser, then sent to the Kitar3D server and its AI service. Nothing is kept.`}</p>
            <button type="button" className="k-button" disabled={busy || photos.length < MIN_PHOTOS} onClick={() => onCombine(photos)}>{busy ? 'Reading the photos…' : 'Combine these'}</button>
          </footer>
        </>
      )}

      {result && (
        <>
          <section aria-label="What each photo is">
            <div className="k-combine__sub"><h3>What each photo is, and whether it may be used</h3><DecisionBadge kind="code" /></div>
            {result.items.length > 0 ? (
              <ol className="k-combine__items">
                {result.items.map(x => (
                  <li key={x.n} className={`k-combine__item k-combine__item--${x.state}`}>
                    <span className="k-combine__n">{x.n}</span>
                    {urls[x.n - 1] && <img src={urls[x.n - 1]} alt="" />}
                    <div>
                      <strong>{x.name ?? 'Not recognised'}</strong>{x.confidence != null && x.name && <span className="k-muted"> · the AI is {Math.round(x.confidence * 100)}% sure</span>}
                      <p><span className={`k-tag${x.state === 'refused' ? ' k-tag--danger' : x.state === 'allowed' ? '' : ' k-tag--warning'}`}>{STATE_LABEL[x.state]}</span> {x.reason}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p>The photos were not read.</p>}
          </section>

          <section aria-label="Combined ideas">
            <div className="k-combine__sub"><h3>{result.improved ? 'Ideas, after a second look' : 'Ideas that join them'}</h3><DecisionBadge kind="ai" /></div>
            {result.message && <p className="k-combine__note" role="status">{result.message}</p>}
            {result.improved && <p className="k-muted">A second AI call criticised the first set and rewrote it. The rewritten ideas were checked by the same rules.</p>}
            {result.ideas.length > 0 && (
              <ul className="k-combine__ideas">
                {result.ideas.map(idea => (
                  <li key={idea.title} className="k-combine__idea">
                    <h4>{idea.title}</h4>
                    <p>{idea.what_it_is}</p>
                    <ul className="k-combine__roles" aria-label="What each item becomes">
                      {idea.uses.map(n => { const item = result.items.find(x => x.n === n); const role = idea.roles.find(r => r.n === n); return (
                        <li key={n}><span className="k-combine__n">{n}</span>{urls[n - 1] && <img src={urls[n - 1]} alt="" />}<span><strong>{item?.name ?? `photo ${n}`}</strong>{role ? `: ${role.becomes}` : ''}</span></li>
                      ); })}
                    </ul>
                    <ol>{idea.steps.map(s => <li key={s}>{s}</li>)}</ol>
                    {idea.materials.length > 0 && <p className="k-muted">You also need: {idea.materials.join(', ')}.</p>}
                    {idea.links.length > 0 && <p className="k-combine__sell">See what similar things sell for (searches, not prices):{idea.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}</p>}
                    {making && <MakeIdea making={making} idea={idea} busy={busy} />}
                  </li>
                ))}
              </ul>
            )}
            {result.ideas.length > 0 && <p className="k-muted">These are ideas, not checked designs. Nobody has tested that they stand up or hold together: try the joints before you trust them.</p>}
          </section>

          {result.dropped.length > 0 && (
            <section className="k-combine__dropped" aria-label="Ideas code dropped">
              <div className="k-combine__sub"><h3>Ideas code dropped</h3><DecisionBadge kind="code" /></div>
              <ul>{result.dropped.map(d => <li key={d.title}><strong>{d.title}</strong>: {d.reason}</li>)}</ul>
            </section>
          )}

          <details className="k-combine__rules">
            <summary>The rules every idea must pass</summary>
            <ul>{result.rules.map(r => <li key={r.id}>{r.text}</li>)}</ul>
          </details>
          {error && <p className="k-combine__problem" role="alert">{error}</p>}
          <footer className="k-combine__foot">
            <button type="button" className="k-combine__reset" disabled={busy} onClick={clear}>Start again with other photos</button>
            {onImprove && result.ideas.length > 0 && allowed.length >= 2 && <button type="button" className="k-button" disabled={busy} onClick={onImprove}>{busy ? 'Taking a second look…' : result.improved ? 'Improve again' : 'Improve these ideas'}</button>}
          </footer>
        </>
      )}
    </section>
  );
}
