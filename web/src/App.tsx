import { useEffect, useState } from 'react';
import { api, fileToDataUrl, type Health } from './api';
import type { Hi3dQuote, Hi3dTask, Hi3dUsage, AgentRun, Analysis, Aspect, AspectResult, CheckResult, Concept, Handover, Ideas, Inventory, LlmUsage, ModelPart, OrgType, UpcycleRun, WorthWhatIf } from './types';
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

const routeOf = (hash: string): Route => (hash.startsWith('#/item') ? 'item' : hash.startsWith('#/assets') ? 'assets' : hash.startsWith('#/settings') ? 'settings' : 'about');
const NONE: Inventory = { materials: [], tools: [] };
type WrittenOff = { analysis: Analysis; aspect: Aspect; result: AspectResult | null; confirm: Record<string, boolean> };
type Make3D = { source: { mime: string; image_base64: string } | null; quote: Hi3dQuote | null; balance: number | null; task: Hi3dTask | null; usage: Hi3dUsage | null };
const NO_3D: Make3D = { source: null, quote: null, balance: null, task: null, usage: null };
type Upcycle = { handover: Handover; options: (Inventory & { note?: string }) | null; inventory: Inventory; run: UpcycleRun | null; check: CheckResult | null; concept: Concept | null; approved: boolean };

// The list behind the landing page's worked example. It is sent to the server as it is; the figures shown are the server's.
const EXAMPLE_LIST = 'jenis,kuantiti\nKomputer Riba,10\nKomputer Meja,5\nTelefon Bimbit,20\n';
const SAVED_KEY = 'kitar3d.recipes';
const PRICE_KEY = 'kitar3d.hi3d-credit-price';
const readPrice = () => { try { return localStorage.getItem(PRICE_KEY) ?? ''; } catch { return ''; } };
const readSaved = (): SavedRecipe[] => { try { const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

// All state and every request live here. The pages below only show what they are given.
export default function App() {
  const [route, setRoute] = useState<Route>(() => routeOf(location.hash));
  const [health, setHealth] = useState<Health | 'down' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<AgentRun | null>(null);
  const [whatIf, setWhatIf] = useState<WorthWhatIf | null>(null);
  const [unknown, setUnknown] = useState<Analysis | null>(null);
  const [ideas, setIdeas] = useState<Ideas | null>(null);
  const [ai, setAi] = useState<LlmUsage | null>(null);
  const [up, setUp] = useState<Upcycle | null>(null);
  const [report, setReport] = useState<FleetData | null>(null);
  const [off, setOff] = useState<WrittenOff | null>(null);
  const [m3d, setM3d] = useState<Make3D>(NO_3D);
  const [work, setWork] = useState<Hi3dWork | null>(null);
  const [ends, setEnds] = useState<EndScenesData | null>(null);
  const [sample, setSample] = useState<{ category: string; links: ModelPart[] } | null>(null);
  const [example, setExample] = useState<{ input: string; report: FleetData } | null>(null);
  const [saved, setSaved] = useState<SavedRecipe[]>(readSaved);
  const [creditPrice, setCreditPrice] = useState(readPrice);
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
  const approve3d = (credits: number) => m3d.source && go(() => api.hi3dGenerate({ ...m3d.source!, approve_credits: credits }), r => {
    if (r.status !== 'submitted' || !r.task_id) { setError(r.message ?? 'Hi3D did not accept the job.'); return; }
    setM3d(m => ({ ...m, task: { kind: 'generate', task_id: r.task_id!, state: 'submitted', url: null, cover_url: null, credits_consumed: null, done: false } }));
    poll(r.task_id);
  });

  let page;
  const accepted = up?.concept?.design ?? up?.run?.design ?? null;
  // The settings page reads the balance and the usage record each time it is opened.
  // The AI call count is read again whenever a page with a cost sheet comes up.
  const approved = !!up?.approved;
  useEffect(() => { if (route === 'settings' || approved) api.llmUsage().then(setAi, () => setAi(null)); }, [route, approved]);
  useEffect(() => {
    if (route !== 'settings') return;
    api.hi3dBalance().then(balance => setSpend(s => ({ ...s, balance })), () => setSpend(s => ({ ...s, balance: null })));
    api.hi3dUsage().then(usage => setSpend(s => ({ ...s, usage })), () => setSpend(s => ({ ...s, usage: null })));
  }, [route]);
  if (route === 'settings') page = <SettingsView server={health} balance={spend.balance} usage={spend.usage} ai={ai} creditPrice={creditPrice} onCreditPrice={savePrice} saved={saved} onRemoveSaved={id => keep(saved.filter(r => r.id !== id))} />;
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
      onUnplug={() => run && go(() => api.agentReply({ agent_id: run.agent_id, unplugged: true }), setRun)}
      onAnswer={answer => run && go(() => api.agentReply({ agent_id: run.agent_id, answer }), setRun)}
      onPartPhoto={photo => run && go(async () => api.agentReply({ agent_id: run.agent_id, photo: await fileToDataUrl(photo) }), setRun)}
      onUpcycle={startUpcycle}
      whatIf={whatIf}
      onWhatIf={changes => run?.model_id && run.worth?.fault_id && go(() => api.worthWhatIf({ model_id: run.model_id!, fault_id: run.worth!.fault_id!, ...changes }), setWhatIf)}
      unknown={unknown}
      ideas={ideas}
      onIdeas={() => unknown && go(() => api.ideas(unknown.session_id), setIdeas)}
      onReset={() => { setRun(null); setWhatIf(null); setUnknown(null); setIdeas(null); setError(null); }} />
  );
  return <Shell route={route} server={health === 'down' ? 'down' : health ? { llm: health.llm } : null}>{page}</Shell>;
}
