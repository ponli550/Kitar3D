// The offline designer takes the first fixed design the user's materials allow. When that is for another place than the
// one asked for, the answer says so instead of passing it off as what was wanted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
for (const k of ['ILMU_API_KEY', 'ILMU_BASE_URL']) delete process.env[k];
const { startUpcycle } = await import('../src/upcycle.js');
const inventory = { materials: ['plastic jar', 'string', 'old cloth'], tools: ['scissors', 'marker'] };

test('offline design for another place than the one asked for says so', async () => {
  const a = await startUpcycle({ model_id: 'standing-fan', inventory, preferences: { place: 'desk', holds: 'pens' } });
  assert.equal(a.status, 'design');
  assert.notEqual(a.design.use.place, 'desk');
  assert.match(a.message, new RegExp(`It is made for "${a.design.use.place}", not for the "desk" you asked for`));
  assert.equal(a.design.review, null); assert.equal(a.design.stability.computed, false);
});

test('offline design for the place asked for carries no such note', async () => {
  const a = await startUpcycle({ model_id: 'standing-fan', inventory, preferences: { place: 'hanging', holds: 'a plant' } });
  assert.equal(a.design.use.place, 'hanging');
  assert.equal(a.message, null);
});
