import { useEffect, useRef, useState } from 'react';
import { DecisionBadge, type DecisionKind } from '../components/DecisionBadge';
import { PartsSheet } from '../components/PartsSheet';
import { Hi3dShowcase, type Hi3dWork } from '../components/Hi3dShowcase';
import { CostSheet } from '../components/CostSheet';
import { FleetReport, type FleetData } from '../components/FleetReport';
import { SavedRecipes, type SavedRecipe } from '../components/SavedRecipes';
import { ScrollScene, type SceneShape } from '../components/ScrollScene';
import { setSound, whoosh, thud } from '../sound';
import type { ModelPart } from '../types';
import './Landing.css';

type Chapter = { id: string; sheet: string; kind: DecisionKind; title: string; body: string };
// The shape the 3D scene takes for each chapter, in order.
const SHAPES: SceneShape[] = ['whole', 'apart', 'lineup', 'sorted', 'fleet'];
// What the product does, in the order it happens. Each line describes code that exists in this repository.
const CHAPTERS: Chapter[] = [
  { id: 'input', sheet: 'Photo + one sentence', kind: 'io', title: 'Start with a photo and one sentence', body: 'Say what the item is and what happens when you switch it on. Bahasa Melayu or English.' },
  { id: 'agent', sheet: 'Diagnosis agent', kind: 'ai', title: 'An agent looks, asks and checks', body: 'It picks its own next step: identify the item, ask you a question, or ask for a photo of one part. It stops at a fixed number of steps. If it cannot name the fault, it writes a job card for a repair shop instead of guessing.' },
  { id: 'rules', sheet: 'Rules in code', kind: 'code', title: 'Rules in code make the decision', body: 'Repair cost is set against the price of a new unit. Steps stay hidden until the plug is out. High-voltage devices and sealed battery packs are never opened. The AI cannot overrule any of this.' },
  { id: 'verdict', sheet: 'Fix · or · second life', kind: 'code', title: 'Fix it, or give the parts a second life', body: 'Worth fixing: you get the steps and where to find the part. Not worth fixing: the electrical parts go to a scrap buyer or an e-waste centre, and the safe parts become something new, designed from the materials and tools you already own.' },
  { id: 'fleet', sheet: 'Asset list → report', kind: 'code', title: 'For organisations: the whole write-off list', body: 'Paste a list of written-off assets. One report comes back: what can stay in use, what goes to licensed recovery, and what burning it would cause. Rows that match nothing are listed, never guessed. This part uses no AI.' },
];
// Stated on the page so that nobody has to find it out during a demo.
const LIMITS = [
  'No 3D model of the device yet. The parts view is a schematic.',
  'No resale price is shown: no checked source for one has been found.',
  'No shop labour cost yet, so "take it to a shop" is never the verdict.',
  'No accounts. A saved recipe stays in this browser only.',
];

/** The page that says what Kitar3D is. The device list comes from the server; nothing on this page is a made-up figure. */
export function Landing({ models, serverDown = false, sample = null, work = null, example = null, saved, onRemoveSaved, creditPrice = '' }: { creditPrice?: string; work?: Hi3dWork | null; example?: { input: string; report: FleetData } | null; saved?: SavedRecipe[]; onRemoveSaved?: (id: string) => void; models: { id: string; category: string }[] | null; serverDown?: boolean; sample?: { category: string; links: ModelPart[] } | null }) {
  const [active, setActive] = useState(-1);
  const [sound, setSoundOn] = useState(false);
  const last = useRef(-1);
  const refs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
    }, { rootMargin: '-45% 0px -45% 0px' });
    for (const el of refs.current) if (el) io.observe(el);
    for (const el of document.querySelectorAll<HTMLElement>('.k-land [data-index]')) io.observe(el);
    return () => io.disconnect();
  }, [sample]);
  // One rush of air each time the scene changes shape, and a knock when the parts land in their sorted piles.
  useEffect(() => {
    if (active === last.current) return;
    whoosh(active > last.current ? 'up' : 'down');
    if (active === 3) window.setTimeout(thud, 420);
    last.current = active;
  }, [active]);
  const shape: SceneShape = active < 0 ? 'whole' : active >= SHAPES.length ? 'rest' : SHAPES[active];
  return (
    <div className="k-land">
      {sample && <ScrollScene parts={sample.links} shape={shape} />}
      <section className="k-land__hero" data-index={-1}>
        <p className="k-land__kicker">Job no. — · e-waste · Malaysia</p>
        <h1 className="k-land__title">Snap.<br />Kitar.<br /><span>Jangan buang.</span></h1>
        <p className="k-land__lead">A broken appliance is a decision before it is waste. Kitar3D makes that decision: fix it, pass it to a shop, or turn the safe parts into something else. Every step of the decision is shown.</p>
        <div className="k-land__cta">
          <a className="k-button" href="#/item">Check one item</a>
          <a className="k-land__second" href="#/assets">I have a list of written-off assets</a>
          <button type="button" className="k-land__sound" aria-pressed={sound} onClick={() => { setSound(!sound); setSoundOn(!sound); if (!sound) whoosh('up'); }}>Sound: {sound ? 'on' : 'off'}</button>
        </div>
        {sample && <p className="k-land__scenenote">The blocks behind this page are the {sample.category} as the server holds it: one block per part, sized by its mass. Scroll to take it apart.</p>}
      </section>

      <section className="k-land__story" aria-label="How it works">
        <div className={`k-land__stage${sample ? ' k-land__stage--scene' : ''}`} data-chapter={active} aria-hidden="true">
          <div className="k-land__stack">
            {CHAPTERS.map((c, i) => (
              <div key={c.id} className={`k-land__sheet k-land__sheet--${c.kind}${i === active ? ' k-land__sheet--active' : ''}${i < active ? ' k-land__sheet--past' : ''}`}>
                <span className="k-land__sheetno">{String(i + 1).padStart(2, '0')}</span>
                <span className="k-land__sheetname">{c.sheet}</span>
              </div>
            ))}
          </div>
        </div>
        <ol className="k-land__chapters">
          {CHAPTERS.map((c, i) => (
            <li key={c.id} ref={el => { refs.current[i] = el; }} data-index={i} className={`k-land__chapter${i === active ? ' k-land__chapter--active' : ''}`}>
              <span className="k-land__no">{String(i + 1).padStart(2, '0')}</span>
              <h2 className="k-land__h">{c.title}</h2>
              <p>{c.body}</p>
              <DecisionBadge kind={c.kind} />
            </li>
          ))}
        </ol>
      </section>

      {sample && (
        <section className="k-land__open" aria-label="Open it up" data-index={SHAPES.length}>
          <div>
            <p className="k-land__no">Open it up</p>
            <h2 className="k-land__h">Every device is a parts list first</h2>
            <p>This is the {sample.category} as the server holds it: each part, its material and its mass. A part with no mass in the source is drawn hatched, not guessed.</p>
          </div>
          <PartsSheet title={`${sample.category} · parts`} parts={sample.links} />
        </section>
      )}

      {work && <Hi3dShowcase work={work} />}
      {work && <CostSheet key={creditPrice} creditPrice={creditPrice} product={work.title} jobs={work.jobs} notRecorded={['ILMU AI calls (not recorded yet)']} />}

      {example && (
        <section className="k-land__org" aria-label="For organisations">
          <header className="k-land__orghead">
            <p className="k-land__kicker">For organisations</p>
            <h2 className="k-land__orgtitle">One write-off list in, one report out</h2>
            <p>A worked example. This list was sent to the server, and every figure below is the server's answer for it, burning what-if included.</p>
            <pre className="k-land__input" aria-label="Example asset list">{example.input.trim()}</pre>
            <a className="k-button" href="#/assets">Check your own list</a>
          </header>
          <FleetReport report={example.report} />
        </section>
      )}

      {saved && onRemoveSaved && <SavedRecipes recipes={saved} onRemove={onRemoveSaved} />}

      <section className="k-land__grid">
        <div className="k-card">
          <h2 className="k-title">Devices it knows today</h2>
          {models ? (
            <ul className="k-land__models">{models.map(m => <li key={m.id}>{m.category}</li>)}</ul>
          ) : <p className="k-muted" role="status">{serverDown ? 'This list comes from the server, which is not reachable right now.' : 'Asking the server…'}</p>}
          <p className="k-muted">Each is one typical published device per type, not your exact model.</p>
        </div>
        <div className="k-card">
          <h2 className="k-title">What it does not do yet</h2>
          <ul className="k-land__limits">{LIMITS.map(l => <li key={l}>{l}</li>)}</ul>
        </div>
        <div className="k-card k-land__legend">
          <h2 className="k-title">Who decided what</h2>
          <p><DecisionBadge kind="ai" /> The model chose this step or wrote this text.</p>
          <p><DecisionBadge kind="code" /> A rule or a calculation in code. The model cannot change it.</p>
          <p><DecisionBadge kind="io" /> Something you gave, or something handed back to you.</p>
        </div>
      </section>
    </div>
  );
}
