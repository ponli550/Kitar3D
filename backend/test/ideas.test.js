// The rules that decide which AI upcycle ideas are shown for an item with no parts file.
import { test } from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ILMU_API_KEY;
const { checkIdea, ideasFor, IDEA_RULES } = await import('../src/ideas.js');

const good = { title: 'Kettle planter', what_it_is: 'A painted kettle used as a pot for a small plant.', steps: ['Cut the cord off flush.', 'Paint the outside.', 'Fill with soil and a plant.'], materials: ['paint', 'soil'], could_sell: true, sell_as: 'kettle planter' };

test('ideas: a closed, unpowered idea passes and gets search links, never a price', () => {
  const r = checkIdea(good);
  assert.equal(r.ok, true);
  assert.equal(r.idea.links.length, 3);
  assert.ok(r.idea.links.every(l => l.url.startsWith('https://')));
  assert.equal(JSON.stringify(r.idea).includes('RM'), false);
  assert.deepEqual(checkIdea({ ...good, could_sell: false }).idea.links, []);
});

test('ideas: opening, powering or food use is dropped with the rule it broke', () => {
  assert.equal(checkIdea({ ...good, steps: ['Unscrew the base and remove the heating element.', 'Paint it.'] }).rule, 'stays_closed');
  assert.equal(checkIdea({ ...good, what_it_is: 'A working lamp made by adding a light bulb inside.' }).rule, 'stays_unpowered');
  assert.equal(checkIdea({ ...good, steps: ['Clean it.', 'Plug it in to check it glows.'] }).rule, 'stays_unpowered');
  assert.equal(checkIdea({ ...good, title: 'Ice bucket', what_it_is: 'Holds ice and drinks at a party.' }).rule, 'no_food');
  assert.equal(checkIdea({ title: 'x', what_it_is: '', steps: [] }).rule, 'incomplete');
  assert.equal(checkIdea({ ...good, what_it_is: 'A holder for a small candle.' }).rule, 'no_flame');
  assert.equal(checkIdea({ ...good, steps: ['Drill two holes in the side.', 'Hang it up.'] }).rule, 'stays_closed');
  assert.equal(IDEA_RULES.length, 4);
});

test('ideas: with no AI key nothing is invented, and an unrecognised item is refused', async () => {
  const out = await ideasFor({ item: { category: 'electric kettle' } });
  assert.deepEqual([out.by, out.ideas.length], ['mock', 0]);
  assert.match(out.message, /No AI key/);
  await assert.rejects(ideasFor({ item: { category: 'unknown' } }), /not recognised/);
  await assert.rejects(ideasFor(null), /Unknown session_id/);
});

test('catalogue: over 100 kinds, matched by Malay or English name, longest name first', async () => {
  const { matchType, catalogueSize } = await import('../src/catalogue.js');
  assert.ok(catalogueSize() >= 100);
  assert.equal(matchType('cerek elektrik').id, 'electric_kettle');
  assert.equal(matchType('Old CRT television').id, 'television_crt');
  assert.equal(matchType('peti sejuk dua pintu').id, 'refrigerator');
  assert.equal(matchType('wooden chair'), null);
  assert.equal(matchType(''), null);
  assert.ok(matchType('power bank').hazards[0].text.includes('lithium'));
  assert.equal(matchType('bluetooth speaker').reuse_whole, false);
  assert.equal(matchType('wired speaker').reuse_whole, true);
  assert.equal(matchType('electric toy').reuse_whole, false);
});

test('ideas: a device that is unsafe to keep is refused by code before any AI is asked', async () => {
  const out = await ideasFor({ item: { category: 'refrigerator' } });
  assert.equal(out.by, 'code');
  assert.equal(out.ideas.length, 0);
  assert.match(out.refused.reason, /e-waste collection/);
  assert.equal(out.refused.hazards[0].id, 'refrigerant');
});

test('ideas: only add-ons from the fixed list are kept for the drawing', () => {
  const r = checkIdea({ ...good, add_ons: ['plant', 'laser', 'plant', 'rope', 'paint', 'legs'] });
  assert.deepEqual(r.idea.add_ons, ['plant', 'rope', 'paint']);
  assert.deepEqual(checkIdea(good).idea.add_ons, []);
});

test('llm usage: with no key nothing is recorded and no price is claimed', async () => {
  const { llmUsageReport } = await import('../src/llm.js');
  const r = llmUsageReport();
  assert.deepEqual([r.mode, r.recorded, r.price_per_token], ['mock', null, null]);
});
