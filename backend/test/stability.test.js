// Stability by code: cases small enough to work out by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stability, hull } from '../src/stability.js';

const parts = [{ part: 'base', mass_kg: 0.9, size_cm: { w: 40, h: 40, d: 8 } }, { part: 'stand_pole', mass_kg: 0.8, size_cm: { w: 3, h: 110, d: 3 } }, { part: 'blade', mass_kg: 0.2, size_cm: { w: 40, h: 40, d: 6 } }];
const d = (pieces, place = 'floor') => ({ use: { place, holds: 'x' }, pieces });
const base = (o = {}) => ({ id: 'base', source: 'device_part', ref: 'base', qty: 1, size_cm: { w: 40, h: 8, d: 40 }, rests_on: 'ground', ...o });
const pole = (o = {}) => ({ id: 'pole', source: 'device_part', ref: 'stand_pole', qty: 1, size_cm: { w: 3, h: 110, d: 3 }, rests_on: 'base', ...o });

test('stability: one box tips at atan(half width / half height)', () => {
  const r = stability(d([base()]), parts);
  assert.equal(r.computed, true); assert.equal(r.falls, false);
  assert.equal(r.mass_kg, 0.9);
  assert.deepEqual(r.centre_of_mass_cm, { x: 0, y: 0, z: 4 });
  assert.deepEqual(r.base_cm, { w: 40, d: 40 });
  assert.equal(r.margin_cm, 20);
  assert.equal(r.tip_angle_deg, 78.7, 'atan(20 / 4) = 78.69 degrees');
  assert.equal(r.push_to_tip_kgf, 2.25, '0.9 kg x 20 cm / 8 cm');
  assert.equal(r.edge_load_to_tip_kg, null, 'nothing overhangs');
});

test('stability: a pole centred on the base, worked by hand', () => {
  const r = stability(d([base(), pole()]), parts);
  // z = (0.9 x 4 + 0.8 x (8 + 55)) / 1.7 = 54 / 1.7 = 31.76
  assert.equal(r.mass_kg, 1.7); assert.equal(r.centre_of_mass_cm.z, 31.8); assert.equal(r.height_cm, 118);
  assert.equal(r.tip_angle_deg, 32.2, 'atan(20 / 31.76)');
  assert.equal(r.push_to_tip_kgf, 0.29, '1.7 x 20 / 118');
});

test('stability: the same pole shifted past the edge makes it fall on its own', () => {
  const ok = stability(d([base(), pole({ offset_cm: { x: 18, y: 0 } })]), parts);
  // x = 0.8 x 18 / 1.7 = 8.47, margin 20 - 8.47 = 11.53
  assert.equal(ok.centre_of_mass_cm.x, 8.5); assert.equal(ok.margin_cm, 11.5); assert.equal(ok.falls, false);
  const over = stability(d([base(), pole({ offset_cm: { x: 60, y: 0 } })]), parts);
  // x = 0.8 x 60 / 1.7 = 28.24, 8.24 outside
  assert.equal(over.falls, true); assert.equal(over.margin_cm, -8.2); assert.equal(over.tip_angle_deg, 0);
  assert.match(over.text, /falls over on its own: the centre of mass is 8\.2 cm outside the base/);
});

test('stability: a top that overhangs gives the load on its edge that tips it', () => {
  // A 40 cm blade on a 3 cm pole standing on the ground: the base is the pole's 3 x 3 footprint.
  const r = stability(d([pole({ rests_on: 'ground' }), { id: 'top', source: 'device_part', ref: 'blade', qty: 1, size_cm: { w: 40, h: 6, d: 40 }, rests_on: 'pole' }]), parts);
  assert.deepEqual(r.base_cm, { w: 3, d: 3 }); assert.equal(r.margin_cm, 1.5); assert.equal(r.top_piece, 'top');
  // Blade corner is 20 from centre, 18.5 beyond the edge: load = 1.0 kg x 1.5 / 18.5 = 0.081
  assert.equal(r.edge_load_to_tip_kg, 0.08);
  // z = (0.8 x 55 + 0.2 x 113) / 1.0 = 66.6
  assert.equal(r.centre_of_mass_cm.z, 66.6);
  assert.equal(r.tip_angle_deg, 1.3, 'atan(1.5 / 66.6): a mast on a 3 cm foot');
});

test('stability: a cut piece weighs its share of the part; a piece bigger than its part is named', () => {
  const cut = stability(d([base(), pole({ size_cm: { w: 3, h: 22, d: 3 } })]), parts);
  assert.equal(cut.mass_kg, 1.06, '0.9 + 0.8 x 22 / 110');
  const big = stability(d([base({ size_cm: { w: 120, h: 8, d: 120 } })]), parts);
  assert.equal(big.larger_than_part[0].piece, 'base'); assert.equal(big.mass_kg, 0.9, 'never more than the whole part');
  const turned = stability(d([base({ size_cm: { w: 8, h: 40, d: 40 } })]), parts);
  assert.equal(turned.larger_than_part.length, 0, 'a part stood on its edge is the same part');
  assert.equal(turned.tip_angle_deg, 11.3, 'atan(4 / 20): the base on its edge');
});

test('stability: materials with no mass on file are named as not counted, never guessed', () => {
  const r = stability(d([base(), { id: 'jar', source: 'material', ref: 'plastic jar', qty: 1, size_cm: { w: 10, h: 15, d: 10 }, rests_on: 'base' }]), parts);
  assert.deepEqual(r.not_counted, ['plastic jar']); assert.equal(r.mass_kg, 0.9); assert.equal(r.height_cm, 8, 'height is of the pieces that were counted');
  const none = stability(d([{ id: 'jar', source: 'material', ref: 'plastic jar', qty: 1, size_cm: { w: 10, h: 15, d: 10 }, rests_on: 'ground' }]), parts);
  assert.equal(none.computed, false); assert.equal(none.reason, 'no_mass');
});

test('stability: hanging and wall designs, missing layout and circles are not computed', () => {
  assert.equal(stability(d([base()], 'hanging'), parts).reason, 'held_by_fasteners');
  assert.equal(stability(d([base()], 'wall'), parts).reason, 'held_by_fasteners');
  const a = stability(d([base(), { id: 'pole', source: 'device_part', ref: 'stand_pole', qty: 1 }]), parts);
  assert.equal(a.reason, 'no_layout'); assert.deepEqual(a.missing, ['pole']);
  assert.equal(stability(d([base({ rests_on: 'pole' }), pole()]), parts).reason, 'no_layout');
  assert.equal(stability(d([base({ rests_on: 'nowhere' })]), parts).reason, 'no_layout');
  assert.equal(stability(d([base({ size_cm: { w: 40, h: -1, d: 40 } })]), parts).reason, 'no_layout');
  assert.equal(stability({}, parts).computed, false);
});

test('stability: two feet apart make one base (convex hull)', () => {
  assert.equal(hull([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]).length, 4);
  const foot = (id, x) => ({ id, source: 'device_part', ref: 'blade', qty: 1, size_cm: { w: 4, h: 4, d: 4 }, rests_on: 'ground', offset_cm: { x, y: 0 } });
  const r = stability(d([foot('a', -20), foot('b', 20)]), parts);
  assert.deepEqual(r.base_cm, { w: 44, d: 4 }); assert.equal(r.margin_cm, 2, 'the narrow way');
});
