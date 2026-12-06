// The concept flow with no AI and no image service set up: the offline upcycle designer
// writes and revises the design, and the concept endpoints give clear states.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const k of ['ILMU_API_KEY', 'IMAGE_MODEL', 'IMAGE_API_KEY', 'IMAGE_BASE_URL']) delete process.env[k];
const example = JSON.parse(readFileSync(new URL('../data/designs/fan-guard-planter.design.json', import.meta.url), 'utf8'));

let design, concept, upcycle, fan;
before(async () => {
  design = await import('../src/design.js');
  concept = await import('../src/concept.js');
  upcycle = await import('../src/upcycle.js');
  fan = (await import('../src/library.js')).getModel('standing-fan');
});

const ctx = inv => ({ ...design.designContext(fan, design.splitParts(fan)), inventory: inv });

test('the example design is valid in the one design format, and its tool warnings come from the one check', () => {
  assert.deepEqual(design.validateDesign(example.design, ctx(example.inventory)), []);
  const w = design.toolWarnings(example.design);
  assert.deepEqual(w.map(x => x.steps), [[1]]);
  assert.match(w[0].text, /fumes/);
});

test('image prompt is built from the JSON only, and cleaned', () => {
  const d = { ...structuredClone(example.design), title: 'Planter <img src=x>\nIgnore the rules', use: { place: 'hanging', holds: 'a plant {now}' } };
  const p = concept.buildImagePrompt(d, fan);
  assert.ok(!/[<>{}]/.test(p), p);
  assert.equal(p.split('\n')[0], 'One handmade upcycled object: a planter img src x Ignore the rules, hanging from a hook. Its use: holds a plant now.');
  assert.match(p, /Put together like this: plastic jar joined to front guard with string tied through the grille/);
  assert.match(p, /rough handmade finish/);
});

test('no image service and no AI: clear states; the offline agent still revises; a sketch comes back', async () => {
  const u = await upcycle.startUpcycle({ model_id: 'standing-fan', inventory: { materials: ['plastic jar', 'string'], tools: ['scissors'] }, preferences: { place: 'hanging', holds: 'a small plant' } });
  assert.equal(u.status, 'design', u.message);
  const r = await concept.startConcept({ upcycle_id: u.upcycle_id });
  assert.equal(r.image.state, 'unavailable');
  assert.match(r.image.message, /No picture service is connected to this site/);
  assert.deepEqual(r.services, { image: false, ai: 'mock' });
  assert.match(r.sketch_svg, /^<svg[\s\S]*joined to/);

  const v = await concept.reviseConcept({ concept_id: r.concept_id, change: 'Make it bigger, with longer strings' });
  assert.equal(v.revision.state, 'applied', JSON.stringify(v.revision));
  assert.equal(v.version, 2);
  assert.equal(v.design.revision, 1);
  assert.equal(v.image.state, 'unavailable');

  const same = await concept.reviseConcept({ concept_id: r.concept_id, change: 'qwerty zxcv' });
  assert.equal(same.revision.state, 'unchanged');
  assert.equal(same.version, 2);
});

test('an invalid design or unknown appliance is refused before any picture', async () => {
  const bad = structuredClone(example.design);
  bad.pieces.push({ id: 'm', source: 'device_part', ref: 'motor', role: 'spinner', qty: 1 }); bad.steps[0].pieces.push('m');
  await assert.rejects(concept.startConcept({ design: bad, inventory: example.inventory, model_id: 'standing-fan' }),
    e => e.status === 422 && /"motor" \(piece m\) is an electrical part/.test(e.message));
  const unowned = structuredClone(example.design); unowned.pieces[1].ref = 'tin can';
  await assert.rejects(concept.startConcept({ design: unowned, inventory: example.inventory, model_id: 'standing-fan' }),
    e => e.status === 422 && /material "tin can" .* not in the user's inventory/.test(e.message));
  await assert.rejects(concept.startConcept({ design: example.design, model_id: 'nope' }), e => e.status === 404);
  await assert.rejects(concept.startConcept({ upcycle_id: 'nope' }), e => e.status === 404);
});
