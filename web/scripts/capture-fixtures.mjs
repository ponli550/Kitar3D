// Captures real backend responses for Storybook. Nothing in src/fixtures is typed by hand:
// run `pnpm fixtures` after the backend or its data changes.
// The stand-in AI is used (no key, no outside call); every number comes from the backend's data files.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

delete process.env.ILMU_API_KEY;
process.env.FEEDBACK_FILE = path.join(os.tmpdir(), `kitar3d-fixture-feedback-${process.pid}.jsonl`);
const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.join(here, '..', '..', 'backend', 'src');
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
