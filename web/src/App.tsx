import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, fileToDataUrl, pictureFile, type Health } from './api';
import type { Making, Hi3dQuote, Hi3dTask, Hi3dUsage, AgentRun, Analysis, Aspect, AspectResult, CheckResult, Combined, CombineMake, Concept, Handover, Ideas, Inventory, LlmUsage, OwnCreation, OwnHi3d, TokenPrice, ModelPart, OrgType, UpcycleRun, WorthWhatIf } from './types';
import type { FleetData } from './components/FleetReport';
import type { StartInput } from './components/StartForm';
import { Shell, type Route } from './pages/Shell';
import { Landing } from './pages/Landing';
import type { Hi3dWork } from './components/Hi3dShowcase';
import type { EndScenesData } from './components/EndScenes';
import type { SavedRecipe } from './components/SavedRecipes';
import { DiagnosisView } from './pages/DiagnosisView';
import { UpcycleView } from './pages/UpcycleView';
import { FleetView } from './pages/FleetView';
import { WrittenOffView } from './pages/WrittenOffView';
import { SettingsView, type SettingsProps } from './pages/SettingsView';
type Paid = { status: 'needs_approval' | 'submitted'; quote: Hi3dQuote; task_id?: string; message?: string };

const routeOf = (hash: string): Route => (hash.startsWith('#/item') ? 'item' : hash.startsWith('#/assets') ? 'assets' : hash.startsWith('#/settings') ? 'settings' : 'about');
const NONE: Inventory = { materials: [], tools: [] };
type WrittenOff = { analysis: Analysis; aspect: Aspect; result: AspectResult | null; confirm: Record<string, boolean> };
type Make3D = { source: { mime: string; image_base64: string } | null; quote: Hi3dQuote | null; balance: number | null; task: Hi3dTask | null; usage: Hi3dUsage | null };
const NO_3D: Make3D = { source: null, quote: null, balance: null, task: null, usage: null };
type Upcycle = { handover: Handover; options: (Inventory & { note?: string }) | null; inventory: Inventory; run: UpcycleRun | null; check: CheckResult | null; concept: Concept | null; approved: boolean };

// The list behind the landing page's worked example. It is sent to the server as it is; the figures shown are the server's.
const EXAMPLE_LIST = 'jenis,kuantiti\nKomputer Riba,10\nKomputer Meja,5\nTelefon Bimbit,20\n';
const SAVED_KEY = 'kitar3d.recipes';
// The work in progress, kept in this browser so a refresh comes back to the same place. The server holds the sessions it refers to.
const WORK_KEY = 'kitar3d.work';
type Work = { run: AgentRun | null; whatIf: WorthWhatIf | null; unknown: Analysis | null; ideas: Ideas | null; up: Upcycle | null; off: WrittenOff | null; task: Hi3dTask | null };
const readWork = (): Partial<Work> => { try { const v = JSON.parse(localStorage.getItem(WORK_KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
function keepWork(w: Work) {
  const empty = !w.run && !w.unknown && !w.up && !w.off && !w.task;
  try { if (empty) localStorage.removeItem(WORK_KEY); else localStorage.setItem(WORK_KEY, JSON.stringify(w)); }
  catch {
    // Too big for the browser's store (a concept picture can be): keep the rest without the picture's bytes.
    try { localStorage.setItem(WORK_KEY, JSON.stringify({ ...w, up: w.up?.concept ? { ...w.up, concept: { ...w.up.concept, image: { ...w.up.concept.image, base64: '' } } } : w.up })); } catch { /* storage is off: the work lasts for this visit only */ }
  }
}
const PRICE_KEY = 'kitar3d.hi3d-credit-price';
const TOKEN_KEY = 'kitar3d.ilmu-token-price';
const readTokenPrice = (): TokenPrice => { try { const v = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? '{}'); return { input: typeof v.input === 'string' ? v.input : '', output: typeof v.output === 'string' ? v.output : '' }; } catch { return { input: '', output: '' }; } };
const readPrice = () => { try { return localStorage.getItem(PRICE_KEY) ?? ''; } catch { return ''; } };
const readSaved = (): SavedRecipe[] => { try { const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

// All state and every request live here. The pages below only show what they are given.
export default function App() {
  const [route, setRoute] = useState<Route>(() => routeOf(location.hash));
  const [health, setHealth] = useState<Health | 'down' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [was] = useState(readWork);
  const [run, setRun] = useState<AgentRun | null>(was.run ?? null);
  const [whatIf, setWhatIf] = useState<WorthWhatIf | null>(was.whatIf ?? null);
  const [unknown, setUnknown] = useState<Analysis | null>(was.unknown ?? null);
  const [ideas, setIdeas] = useState<Ideas | null>(was.ideas ?? null);
  const [combined, setCombined] = useState<Combined | null>(null);
  const [make, setMake] = useState<CombineMake | null>(null);
  // Each new make, close or clear gets a new number, so a check still on its way for an old one is ignored.
  const makeRun = useRef(0);
  // The picture request for the idea being made, kept as it was when chosen: the list may be replaced while a price is on screen.
  const makeAsk = useRef<((approve?: number) => Promise<Paid>) | null>(null);
  const [ai, setAi] = useState<LlmUsage | null>(null);
  const [own, setOwn] = useState<OwnHi3d | null>(null);
  const [mine, setMine] = useState<{ items: OwnCreation[] | null; viewing: Hi3dTask | null }>({ items: null, viewing: null });
  const [up, setUp] = useState<Upcycle | null>(was.up ?? null);
  const [report, setReport] = useState<FleetData | null>(null);
  const [off, setOff] = useState<WrittenOff | null>(was.off ?? null);
  const [m3d, setM3d] = useState<Make3D>(() => ({ ...NO_3D, task: was.task ?? null }));
  const [work, setWork] = useState<Hi3dWork | null>(null);
  const [ends, setEnds] = useState<EndScenesData | null>(null);
  const [sample, setSample] = useState<{ category: string; links: ModelPart[] } | null>(null);
  const [example, setExample] = useState<{ input: string; report: FleetData } | null>(null);
  const [saved, setSaved] = useState<SavedRecipe[]>(readSaved);
  const [creditPrice, setCreditPrice] = useState(readPrice);
  const [tokenPrice, setTokenPrice] = useState<TokenPrice>(readTokenPrice);
  const saveTokenPrice = (v: TokenPrice) => { setTokenPrice(v); try { localStorage.setItem(TOKEN_KEY, JSON.stringify(v)); } catch { /* storage is off: the prices last for this visit only */ } };
  const [spend, setSpend] = useState<{ balance: SettingsProps['balance']; usage: Hi3dUsage | null }>({ balance: null, usage: null });
  const savePrice = (v: string) => { setCreditPrice(v); try { localStorage.setItem(PRICE_KEY, v); } catch { /* storage is off: the price lasts for this visit only */ } };
  const keep = (next: SavedRecipe[]) => { setSaved(next); try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { /* storage is off: the list lasts for this visit only */ } };

  useEffect(() => {
    const on = () => { setRoute(routeOf(location.hash)); setError(null); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    api.health().then(setHealth, () => setHealth('down'));
    api.model('standing-fan').then(setSample, () => setSample(null));
    api.fleet({ csv: EXAMPLE_LIST, org_type: 'government' }).then(report => setExample({ input: EXAMPLE_LIST, report }), () => setExample(null));
    // The record of what the team made with Hi3D: a static file next to the picture and the model it lists.
    fetch('/hi3d/work.json').then(r => (r.ok ? r.json() : null)).then(setWork, () => setWork(null));
    fetch('/hi3d/scenes.json').then(r => (r.ok ? r.json() : null)).then(setEnds, () => setEnds(null));
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // One request at a time; a failure becomes a sentence on the page and changes nothing else.
  async function go<T>(work: () => Promise<T>, done: (value: T) => void) {
    setBusy(true); setError(null);
    try { done(await work()); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  }
  const patchUp = (p: Partial<Upcycle>) => setUp(u => (u ? { ...u, ...p } : u));

  const startUpcycle = (handover: Handover) => {
    setUp({ handover, options: null, inventory: NONE, run: null, check: null, concept: null, approved: false });
    void go(() => api.inventory(), options => patchUp({ options }));
  };
  const design = (r: UpcycleRun, u: Upcycle) => {
    patchUp({ run: r, check: null });
    if (r.design) void go(() => api.designCheck({ session_id: u.handover.session_id, design: r.design!, inventory: u.inventory }), check => patchUp({ check }));
  };

  // The item is recognised first. A written-off kind of device goes to the options; anything else goes to the diagnosis agent.
  const start = (input: StartInput) => { setWhatIf(null); setUnknown(null); setIdeas(null); return go(async () => {
    const analysis = await api.analyze(input);
    // No parts file for this kind of item: not an error. The page shows what the AI saw and what is safe to do.
    if (!analysis.model_id) return { unknown: analysis };
    if (analysis.kind === 'total_loss') return { analysis, result: await api.aspect('sell_parts', { session_id: analysis.session_id }) };
    return { run: await api.agentStart(input) };
  }, r => ('unknown' in r ? setUnknown(r.unknown!) : 'run' in r ? setRun(r.run!) : setOff({ analysis: r.analysis!, aspect: 'sell_parts', result: r.result!, confirm: {} }))); };
  const showAspect = (o: WrittenOff, aspect: Aspect, confirm = o.confirm) => {
    setOff({ ...o, aspect, confirm, result: null });
    void go(() => api.aspect(aspect, { session_id: o.analysis.session_id, confirm }), result => setOff(x => (x ? { ...x, result } : x)));
  };

  // Hi3D. Asking the price spends nothing; the job is sent only when the user presses the spend button with that price.
  const quote3d = (source: 'concept' | File) => go(async () => {
    let src: Make3D['source'];
    if (source === 'concept') src = { mime: up?.concept?.image.mime ?? 'image/png', image_base64: up?.concept?.image.base64 ?? '' };
    else { const m = /^data:([^;]+);base64,(.*)$/s.exec(await fileToDataUrl(source)); src = { mime: m![1], image_base64: m![2] }; }
    const q = await api.hi3dGenerate(src);
    const balance = await api.hi3dBalance().then(b => b.credits, () => null);
    return { source: src, quote: q.quote, balance };
  }, r => setM3d(m => ({ ...m, ...r })));
  const poll = (task_id: string) => api.hi3dTask(task_id).then(task => {
    setM3d(m => ({ ...m, task }));
    if (task.done) void api.hi3dUsage().then(usage => setM3d(m => ({ ...m, usage })), () => {});
    else window.setTimeout(() => poll(task_id), 6000);
  }, e => setError(e instanceof Error ? e.message : 'The Hi3D job could not be checked.'));
  // Checks a picture or model job for a chosen combined idea until it ends. It gives up after about 15 minutes, and three
  // failed checks in a row; a close or a new choice stops it.
  const pollMake = (task_id: string, which: 'picture' | 'model', mine: number, tries = 0, misses = 0) => {
    if (makeRun.current !== mine) return;
    api.hi3dTask(task_id).then(task => {
      if (makeRun.current !== mine) return;
      setMake(m => m && { ...m, [which]: task });
      if (task.done) { void api.ownHi3d().then(setOwn, () => {}); return; }
      if (tries >= 150) { setError('Hi3D is taking too long. The job may still finish: look in Settings, under your Hi3D account.'); return; }
      window.setTimeout(() => pollMake(task_id, which, mine, tries + 1, 0), 6000);
    }, e => {
      if (makeRun.current !== mine) return;
      if (misses >= 2) { setError(e instanceof Error ? e.message : 'The Hi3D job could not be checked.'); return; }
      window.setTimeout(() => pollMake(task_id, which, mine, tries + 1, misses + 1), 6000);
    });
  };
  const approve3d = (credits: number) => m3d.source && go(() => api.hi3dGenerate({ ...m3d.source!, approve_credits: credits }), r => {
    if (r.status !== 'submitted' || !r.task_id) { setError(r.message ?? 'Hi3D did not accept the job.'); return; }
    setM3d(m => ({ ...m, task: { kind: 'generate', task_id: r.task_id!, state: 'submitted', url: null, cover_url: null, credits_consumed: null, done: false } }));
    poll(r.task_id);
  });

  // A new result opens at its top, where the verdict is, not at the scroll position of the form it replaced. Unplugging,
  // a what-if and a revised design change only part of a screen, so they stay where they are.
  const itemView = up ? `upcycle ${up.approved ? 'approved' : up.concept ? 'concept' : up.run?.design ? 'design' : up.run ? 'questions' : 'stock'}`
    : off ? 'written off' : run ? `diagnosis ${run.agent_id} ${run.worth ? 'verdict' : ''}` : unknown ? 'unknown' : 'start';
  const view = `${itemView} / ${report ? 'report' : 'list'}`;
  const shownView = useRef(view);
  useLayoutEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    window.scrollTo(0, 0);
  }, [view]);

  useEffect(() => { keepWork({ run, whatIf, unknown, ideas, up, off, task: m3d.task }); }, [run, whatIf, unknown, ideas, up, off, m3d.task]);
  // A Hi3D job that was still building when the page was refreshed is picked up again.
  useEffect(() => { if (was.task && !was.task.done) poll(was.task.task_id); if (was.up?.approved) void api.hi3dUsage().then(usage => setM3d(m => ({ ...m, usage })), () => {}); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** "Make this one" for a list of ideas: price, picture, price, 3D model. `ask` is the picture request for that kind of idea. */
  const makingFor = <I extends { title: string }>(ask: (idea: I, approve?: number) => Promise<Paid>): Making<I> => ({
    ownAccount: !!own?.connected, make,
    onMake: idea => { const mine = ++makeRun.current; makeAsk.current = approve => ask(idea, approve); setMake({ title: idea.title, pictureQuote: null, picture: null, modelQuote: null, model: null });
      void go(() => makeAsk.current!(), r => { if (makeRun.current === mine) setMake(m => m && { ...m, pictureQuote: r.quote }); }); },
    onModelPrice: () => { const mine = makeRun.current; const id = make?.picture?.task_id; if (id) void go(() => api.combineModel(id), r => { if (makeRun.current === mine) setMake(m => m && { ...m, modelQuote: r.quote }); }); },
    onSpend: () => {
      const mine = makeRun.current, m = make, picture = makeAsk.current;
      if (!m) return;
      const started = (which: 'picture' | 'model') => (r: Paid) => {
        if (makeRun.current !== mine) return;
        if (r.status !== 'submitted' || !r.task_id) { setError(r.message ?? 'Hi3D did not accept the job.'); return; }
        setMake(x => x && { ...x, [which]: { kind: which, task_id: r.task_id!, state: 'submitted', url: null, cover_url: null, credits_consumed: null, done: false } });
        pollMake(r.task_id, which, mine);
      };
      if (!m.picture && m.pictureQuote && picture) void go(() => picture(m.pictureQuote!.credits), started('picture'));
      else if (m.picture?.done && m.modelQuote && !m.model) void go(() => api.combineModel(m.picture!.task_id, m.modelQuote!.credits), started('model'));
    },
    onClose: () => { makeRun.current++; setMake(null); },
  });
  let page;
  const accepted = up?.concept?.design ?? up?.run?.design ?? null;
  // The settings page reads the balance and the usage record each time it is opened.
  // The AI call count is read again whenever a page with a cost sheet comes up.
  const approved = !!up?.approved;
  useEffect(() => { if (route === 'settings' || route === 'item' || approved) api.ownHi3d().then(o => { setOwn(o); if (o.connected && route === 'settings') api.ownHistory().then(h => setMine(m => ({ ...m, items: h.items })), () => setMine(m => ({ ...m, items: null }))); }, () => setOwn({ connected: false })); }, [route, approved]);
  useEffect(() => { if (route === 'settings' || approved) api.llmUsage().then(setAi, () => setAi(null)); }, [route, approved]);
  useEffect(() => {
    if (route !== 'settings') return;
    api.hi3dBalance().then(balance => setSpend(s => ({ ...s, balance })), () => setSpend(s => ({ ...s, balance: null })));
    api.hi3dUsage().then(usage => setSpend(s => ({ ...s, usage })), () => setSpend(s => ({ ...s, usage: null })));
  }, [route]);
  if (route === 'settings') page = <SettingsView server={health} balance={spend.balance} usage={spend.usage} ai={ai} tokenPrice={tokenPrice} onTokenPrice={saveTokenPrice} own={own} onDisconnect={() => void api.ownHi3dDisconnect().then(o => { setOwn(o); setMine({ items: null, viewing: null }); }, () => {})} creations={mine.items} viewing={mine.viewing} onViewCreation={id => void go(() => api.hi3dTask(id), viewing => setMine(m => ({ ...m, viewing })))} creditPrice={creditPrice} onCreditPrice={savePrice} saved={saved} onRemoveSaved={id => keep(saved.filter(r => r.id !== id))} />;
  else if (route === 'about') page = <Landing ends={ends} models={health && health !== 'down' ? (health.models as { id: string; category: string }[]) : null} serverDown={health === 'down'} sample={sample} work={work} example={example} />;
  else if (route === 'assets') page = (
    <FleetView ends={ends} report={report} busy={busy} error={error} onReset={() => setReport(null)}
      onSubmit={(input: { csv: string; org_type: OrgType }) => go(() => api.fleet(input), setReport)} />
  );
  else if (up) page = (
    <UpcycleView handover={up.handover} options={up.options} inventoryNote={up.options?.note} inventory={up.inventory} run={up.run} check={up.check} concept={up.concept} approved={up.approved} busy={busy} error={error}
      onInventory={inventory => patchUp({ inventory })}
      onStart={() => go(() => api.upcycleStart({ session_id: up.handover.session_id, inventory: up.inventory }), r => design(r, up))}
      onAnswer={answers => up.run && go(() => api.upcycleReply({ upcycle_id: up.run!.upcycle_id, answers }), r => design(r, up))}
      onConcept={() => up.run && go(() => api.conceptStart({ upcycle_id: up.run!.upcycle_id }), concept => patchUp({ concept }))}
      onRevise={change => up.concept && go(() => api.conceptRevise({ concept_id: up.concept!.concept_id, change }), concept => patchUp({ concept }))}
      onApprove={() => { patchUp({ approved: true }); setM3d(NO_3D); void api.hi3dUsage().then(usage => setM3d(m => ({ ...m, usage })), () => {}); }}
      make3d={{ quote: m3d.quote, balance: m3d.balance, task: m3d.task, usage: m3d.usage, onQuote: quote3d, onApprove: approve3d }}
      creditPrice={creditPrice}
      ai={ai}
      tokenPrice={tokenPrice}
      ownAccount={own?.connected}
      saved={!!accepted && saved.some(r => r.id === accepted.id)}
      onSave={() => accepted && keep([{ id: accepted.id, title: accepted.title, what_it_is: accepted.what_it_is, pieces: accepted.pieces.length, steps: accepted.steps.length, tools: accepted.tools, saved_at: new Date().toISOString() }, ...saved.filter(r => r.id !== accepted.id)])}
      onBack={() => { setUp(null); setError(null); }} />
  );
  else if (off) page = (
    <WrittenOffView ends={ends} category={off.result?.model.category ?? off.analysis.item.category ?? 'item'} aspect={off.aspect} result={off.result} busy={busy} error={error}
      onAspect={aspect => showAspect(off, aspect)}
      onConfirm={kind => showAspect(off, off.aspect, { ...off.confirm, [kind]: true })}
      onReset={() => { setOff(null); setError(null); }} />
  );
  else page = (
    <DiagnosisView run={run} busy={busy} error={error}
      onStart={start}
      loadPhoto={pictureFile}
      combined={combined}
      onCombine={photos => go(() => api.combine(photos), setCombined)}
      onImprove={() => combined && go(() => api.combineImprove(combined), r => setCombined(c => c && (r.ideas.length ? { ...c, ideas: r.ideas, dropped: r.dropped, improved: r.improved, message: r.message } : { ...c, message: r.message ?? 'The second look gave nothing usable. The first set stands.' })))}
      onCombineClear={() => { makeRun.current++; setMake(null); setCombined(null); setError(null); }}
      making={makingFor((idea, approve) => api.combinePicture(combined!, idea, approve))}
      ideaMaking={makingFor((idea, approve) => api.ideaPicture(unknown!.session_id, idea, approve))}
      onUnplug={() => run && go(() => api.agentReply({ agent_id: run.agent_id, unplugged: true }), setRun)}
      onAnswer={answer => run && go(() => api.agentReply({ agent_id: run.agent_id, answer }), setRun)}
      onPartPhoto={photo => run && go(async () => api.agentReply({ agent_id: run.agent_id, photo: await fileToDataUrl(photo) }), setRun)}
      onUpcycle={startUpcycle}
      whatIf={whatIf}
      onWhatIf={changes => run?.model_id && run.worth?.fault_id && go(() => api.worthWhatIf({ model_id: run.model_id!, fault_id: run.worth!.fault_id!, ...changes }), setWhatIf)}
      unknown={unknown}
      ideas={ideas}
      onIdeas={() => unknown && go(() => api.ideas(unknown.session_id), setIdeas)}
      onReset={() => { makeRun.current++; setMake(null); setRun(null); setWhatIf(null); setUnknown(null); setIdeas(null); setError(null); }} />
  );
  return <Shell route={route} server={health === 'down' ? 'down' : health ? { llm: health.llm } : null}>{page}</Shell>;
}
