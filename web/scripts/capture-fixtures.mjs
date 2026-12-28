// Captures real backend responses for Storybook. Nothing in src/fixtures is typed by hand:
// run `pnpm fixtures` after the backend or its data changes.
// The stand-in AI is used (no key, no outside call); every number comes from the backend's data files.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

delete process.env.ILMU_API_KEY;
for (const k of ['IMAGE_MODEL', 'IMAGE_API_KEY', 'IMAGE_BASE_URL']) delete process.env[k];
process.env.FEEDBACK_FILE = path.join(os.tmpdir(), `kitar3d-fixture-feedback-${process.pid}.jsonl`);
const here = path.dirname(fileURLToPath(import.meta.url));
// BACKEND_DIR points at another checkout of backend/ (a teammate's branch). Then only the
// sections that checkout adds are captured, so fixtures from main are not overwritten.
const branch = !!process.env.BACKEND_DIR;
const backend = path.join(process.env.BACKEND_DIR || path.join(here, '..', '..', 'backend'), 'src');
const has = f => existsSync(path.join(backend, f));
const out = path.join(here, '..', 'src', 'fixtures');
mkdirSync(out, { recursive: true });

const pipeline = await import(path.join(backend, 'pipeline.js'));
const { getModel } = await import(path.join(backend, 'library.js'));
const { assess } = await import(path.join(backend, 'aspects', 'total-loss.js'));
const { fleet } = await import(path.join(backend, 'fleet.js'));

const save = (name, data) => { writeFileSync(path.join(out, `${name}.json`), JSON.stringify(data, null, 2) + '\n'); console.log(name); };
// The stand-in AI only recognises fans, so other devices are attached to a session directly.
async function session(modelId, org_type) {
  const a = await pipeline.analyze({ text: 'kipas', org_type });
  const m = getModel(modelId);
  pipeline.__setModelForTest(a.session_id, modelId, { category: m.category, brand: null, model: null, confidence: 0.9, visible_damage: [] });
  return a.session_id;
}

if (!branch) {
  { const { listModels } = await import(path.join(backend, 'library.js')); save('models', listModels()); }
  // Hi3D: the price question is answered locally and spends nothing. The balance is read only when the keys are set
  // (run with node --env-file=../backend/.env), otherwise the last captured balance is kept.
  { const h = await import(path.join(backend, 'hi3d.js'));
    save('hi3d.needs-approval', await h.generate({ image_base64: 'AA==', mime: 'image/png' }));
    save('hi3d.usage', h.usage());
    if (h.hi3dConfigured()) save('hi3d.balance', await h.balance()); }
  for (const id of ['laptop', 'desktop-pc', 'smartphone', 'office-printer', 'microwave-oven']) {
    const m = getModel(id);
    save(`${id}.overview`, { model_id: id, category: m.category, notes: m.notes, product_year: m.product_year, parts: m.links, ...assess(m) });
  }

  const gov = await session('laptop', 'government');
  save('laptop.sell-parts.government.ask', await pipeline.runAspect('sell_parts', { session_id: gov }));
  const co = await session('laptop', 'company');
  save('laptop.sell-parts.company', await pipeline.runAspect('sell_parts', { session_id: co, confirm: { data_wiped: true } }));
  save('laptop.upcycle', await pipeline.runAspect('upcycle', { session_id: co, confirm: { data_wiped: true } }));
  save('laptop.recycle', await pipeline.runAspect('recycle', { session_id: co }));
  save('laptop.what-if', await pipeline.runAspect('end_of_life', { session_id: co }));
  const mw = await session('microwave-oven', 'company');
  save('microwave.sell-parts', await pipeline.runAspect('sell_parts', { session_id: mw }));
  save('microwave.upcycle', await pipeline.runAspect('upcycle', { session_id: mw }));

  const fan = await pipeline.analyze({ text: 'kipas berdiri, motor dengung tapi tak berpusing' });
  save('fan.analyze', fan);
  save('fan.repair.ask-unplug', await pipeline.runAspect('repair', { session_id: fan.session_id }));
  save('fan.repair.approved', await pipeline.runAspect('repair', { session_id: fan.session_id, confirm: { unplugged: true } }));
  const burnt = await pipeline.analyze({ text: 'fan has a burning smell and smoke' });
  save('fan.repair.denied', await pipeline.runAspect('repair', { session_id: burnt.session_id, confirm: { unplugged: true } }));

  // An example asset list. The list is an example; every figure worked out from it is the backend's.
  const csv = 'No Siri,Jenis,Kuantiti\nA-001,Komputer Riba,120\nA-002,Komputer Meja,80\nA-003,Telefon Bimbit,40\nA-004,Pencetak,15\nA-005,Ketuhar Gelombang Mikro,3\nA-006,Laser printer,4\nA-007,Kerusi,6\n';
  save('fleet.government', { input_csv: csv, ...fleet({ csv, org_type: 'government' }) });
  const mistyped = 'No Siri,Jenis,Kuantiti\nA-001,Komputer Riba,"1,200"\nA-002,Telefon Bimbit,-5\nA-003,Pencetak,abc\nA-004,Komputer Meja,1,200\n';
  save('fleet.unread-quantity', { input_csv: mistyped, ...fleet({ csv: mistyped, org_type: 'government' }) });
  const none = 'No Siri,Jenis,Kuantiti\nA-001,Pencetak,abc\n';
  save('fleet.none-counted', { input_csv: none, ...fleet({ csv: none, org_type: 'government' }) });
}

// Diagnosis agent and the 50% rule (issues #3 and #4).
if (has('agent.js')) {
  const { startAgent, replyAgent } = await import(path.join(backend, 'agent.js'));
  const diy = await startAgent({ text: 'kipas berdiri, motor dengung tapi tak berpusing' });
  save('agent.diy.waiting-unplug', diy);
  save('agent.diy.done', await replyAgent({ agent_id: diy.agent_id, unplugged: true }));
  const burnt = await startAgent({ text: 'kipas berdiri, bau hangus dan berasap' });
  save('agent.not-worth.start', burnt);
  if (burnt.status === 'waiting_user' && burnt.waiting_for === 'unplugged') save('agent.not-worth.done', await replyAgent({ agent_id: burnt.agent_id, unplugged: true }));
  const dead = await startAgent({ text: 'kipas berdiri mati langsung, tak hidup' });
  save('agent.cannot-decide.start', dead);
  if (dead.status === 'waiting_user' && dead.waiting_for === 'unplugged') save('agent.cannot-decide.done', await replyAgent({ agent_id: dead.agent_id, unplugged: true }));
  const unclear = await startAgent({ text: 'kipas berdiri rosak' });
  save('agent.unclear.question', unclear);
  if (unclear.status === 'waiting_user') save('agent.unclear.handoff', await replyAgent({ agent_id: unclear.agent_id, answer: 'tak tahu' }));
}

// Upcycle agent, design check and concept image (issues #5, #6, #7).
if (has('upcycle.js')) {
  const u = await import(path.join(backend, 'upcycle.js'));
  const { designCheck } = await import(path.join(backend, 'pipeline.js'));
  const inv = u.inventoryDefaults();
  save('upcycle.inventory', inv);
  const inventory = { materials: inv.materials, tools: inv.tools };
  const a = await u.startUpcycle({ model_id: 'standing-fan', inventory });
  save('upcycle.questions', a);
  const b = await u.replyUpcycle({ upcycle_id: a.upcycle_id, answers: ['Gantung di balkoni', 'pokok kecil'] });
  save('upcycle.design', b);
  const c = await u.reviseUpcycle({ upcycle_id: a.upcycle_id, request: 'Make it bigger, with longer strings' });
  save('upcycle.design.revised', c);
  if (b.design) {
    const body = structuredClone(b.design);
    save('design-check.pass', designCheck({ model_id: 'standing-fan', design: body, inventory }));
    const bad = structuredClone(b.design);
    bad.pieces.push({ id: 'spin', source: 'device_part', ref: 'motor', role: 'spinner', qty: 1 });
    try { save('design-check.electrical-part', designCheck({ model_id: 'standing-fan', design: bad, inventory })); }
    catch (e) { save('design-check.electrical-part', { error: e.message, status: e.status ?? null }); }
    try { save('design-check.not-owned', designCheck({ model_id: 'standing-fan', design: body, inventory: { materials: [], tools: [] } })); }
    catch (e) { save('design-check.not-owned', { error: e.message, status: e.status ?? null }); }
  }
  if (has('concept.js')) {
    const c2 = await import(path.join(backend, 'concept.js'));
    const { imageInfo } = await import(path.join(backend, 'image.js'));
    save('concept.image-service', imageInfo());
    try {
      const k = await c2.startConcept({ upcycle_id: a.upcycle_id });
      save('concept.start', k);
      save('concept.revised', await c2.reviseConcept({ concept_id: k.concept_id, change: 'Make it bigger, with longer strings' }));
      save('concept.change-not-understood', await c2.reviseConcept({ concept_id: k.concept_id, change: 'qwerty zxcv' }));
    } catch (e) { save('concept.error', { error: e.message, status: e.status ?? null }); }
  }
}
