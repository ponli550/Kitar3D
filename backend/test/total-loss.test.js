// A written-off laptop, end to end, with the stand-in AI.
import { test } from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ILMU_API_KEY;
const { runAspect } = await import('../src/pipeline.js');
const pipeline = await import('../src/pipeline.js');
const { getModel, matchModel } = await import('../src/library.js');
const { allocate, totalMass, optionNumbers, burnWhatIf, hazardFlags } = await import('../src/simulate.js');
const { assess } = await import('../src/aspects/total-loss.js');
const { runHooks } = await import('../src/hooks.js');
const { emptySuggestion } = await import('../src/contracts.js');
const { fleet, parseCsv, readQuantity } = await import('../src/fleet.js');
const { aspects, ORDER, TOTAL_LOSS_ORDER } = await import('../src/aspects/index.js');

const laptop = () => getModel('laptop');
const item = { category: 'laptop', brand: null, model: null, confidence: 0.9, visible_damage: [] };
const val = (numbers, id) => numbers.find(n => n.id === id).value;
// The stand-in AI only knows fans, so sessions are opened through a tiny test seam.
async function open(org_type = 'company') {
  const a = await pipeline.analyze({ text: 'kipas', org_type });
  pipeline.__setModelForTest(a.session_id, 'laptop', item);
  return a.session_id;
}

test('library: Malay and English names find the laptop; a near-miss finds nothing', () => {
  for (const c of ['Laptop', 'komputer riba', 'Notebook Computer']) assert.equal(matchModel({ category: c }).model?.id, 'laptop', c);
  assert.equal(matchModel({ category: 'lap' }).model, null);
});

test('mass balance: every part has one destination and the options add up to the device', () => {
  const m = laptop(); const total = totalMass(m);
  for (const [option, opts] of [['sell_parts', {}], ['upcycle', { usedParts: ['display_panel', 'casing'] }], ['recycle', {}], ['sell_parts', { withhold: ['storage_drive'] }]]) {
    const rows = allocate(m, option, opts);
    assert.equal(rows.length, m.links.length);
    assert.equal(new Set(rows.map(r => r.part)).size, m.links.length);
    assert.ok(rows.every(r => ['kept_in_use', 'licensed_recovery'].includes(r.destination)));
    const { numbers } = optionNumbers(m, option, opts);
    assert.ok(Math.abs(val(numbers, 'kept_in_use_kg') + val(numbers, 'to_recovery_kg') - total) < 0.002, option);
  }
  assert.equal(val(optionNumbers(m, 'recycle').numbers, 'kept_in_use_kg'), 0);
});

test('no price found means null and a count, never a made-up figure', () => {
  const { numbers } = optionNumbers(laptop(), 'sell_parts');
  assert.equal(val(numbers, 'resale_rm_min'), null);
  assert.equal(val(numbers, 'parts_without_price'), laptop().links.filter(l => l.sellable).length);
  const m = laptop(); m.links.find(l => l.name === 'ram').resale_rm = [20, 40]; m.links.find(l => l.name === 'ram').resale_source = 'test';
  const n2 = optionNumbers(m, 'sell_parts').numbers;
  assert.deepEqual([val(n2, 'resale_rm_min'), val(n2, 'resale_rm_max')], [20, 40]);
});

test('burn what-if: plastic marked flame retardant is left out; "possible" is only flagged', () => {
  const n = burnWhatIf(laptop());
  assert.equal(val(n, 'flame_retardant_plastic_kg'), 0, 'the source does not confirm a flame retardant');
  assert.equal(val(n, 'burnable_plastic_kg'), 0.82);
  assert.ok(hazardFlags(laptop()).some(h => h.hazard === 'bfr_possible' && h.parts.includes('casing')));
  const m = laptop(); m.links.find(l => l.name === 'casing').marking = '>PC+ABS-FR<';
  const n2 = burnWhatIf(m);
  assert.equal(val(n2, 'flame_retardant_plastic_kg'), 0.82);
  assert.equal(val(n2, 'burnable_plastic_kg'), 0);
  assert.ok(val(n, 'burn_mass_without_factor_kg') > 0, 'boards and battery have no burn factor yet');
});

test('a written-off device is offered sell parts, upcycle and recovery; never repair', async () => {
  assert.deepEqual(TOTAL_LOSS_ORDER, ['sell_parts', 'upcycle', 'recycle']);
  const sid = await open();
  await assert.rejects(runAspect('repair', { session_id: sid }), /written off/);
});

test('sell parts: the drive is held back until it is wiped', async () => {
  const sid = await open();
  const r1 = await runAspect('sell_parts', { session_id: sid });
  assert.equal(r1.decision, 'ask');
  assert.ok(!r1.suggestion.parts.some(p => p.part === 'storage_drive'));
  assert.ok(!r1.suggestion.links.some(l => l.label.includes('storage drive')));
  assert.deepEqual(r1.suggestion.needs_confirm, ['data_wiped']);
  assert.equal(r1.overview.options[0].allocation.find(a => a.part === 'storage_drive').destination, 'licensed_recovery');
  const r2 = await runAspect('sell_parts', { session_id: sid, confirm: { data_wiped: true } });
  assert.equal(r2.decision, 'approve');
  assert.ok(r2.suggestion.parts.some(p => p.part === 'storage_drive'));
  assert.equal(r2.suggestion.next_aspect, 'recycle');
});

test('government: no marketplace links, the disposal procedure is named instead', async () => {
  const sid = await open('government');
  const r = await runAspect('sell_parts', { session_id: sid, confirm: { data_wiped: true } });
  assert.equal(r.suggestion.links.length, 0);
  assert.match(r.suggestion.notes[0].text, /AM 2\.7/);
});

test('upcycle: the recipe that opens the battery pack is refused', async () => {
  const sid = await open();
  const r = await runAspect('upcycle', { session_id: sid, confirm: { data_wiped: true } });
  const ids = r.suggestion.recipes.map(x => x.id);
  assert.ok(ids.includes('panel-to-monitor') && ids.includes('casing-to-stand'));
  assert.ok(!ids.includes('battery-cells-powerbank'));
  assert.equal(r.hook_log.find(l => l.rule === 'doNotOpenParts').decision, 'rewrite');
  assert.ok(!assess(laptop()).options[1].recipes.includes('battery-cells-powerbank'));
});

test('what-if is a simulation; nothing recommends or hands over to burning or landfill', async () => {
  const sid = await open();
  const w = await runAspect('end_of_life', { session_id: sid });
  assert.equal(w.suggestion.simulation_only, true);
  assert.equal(w.suggestion.recommended, false);
  assert.equal(w.suggestion.next_aspect, null);
  assert.ok(w.suggestion.hazards.some(h => h.hazard === 'lithium'));
  assert.ok(!ORDER.includes('end_of_life') && !TOTAL_LOSS_ORDER.includes('end_of_life'));
  for (const model of [laptop(), getModel('standing-fan')]) {
    for (const name of ['sell', 'sell_parts', 'upcycle', 'recycle', 'end_of_life']) {
      const s = await aspects[name]({ model, item, org_type: 'company', text: '' });
      assert.ok(!['end_of_life', 'burn', 'landfill'].includes(s.next_aspect), `${model.id}/${name}`);
    }
  }
  const bad = { ...emptySuggestion('recycle'), next_aspect: 'end_of_life', recommended_paths: ['upcycle', 'burn'] };
  const out = runHooks({ suggestion: bad, item, model: laptop() });
  assert.equal(out.suggestion.next_aspect, 'recycle');
  assert.deepEqual(out.suggestion.recommended_paths, ['upcycle']);
});

test('high-voltage device: no recipes or steps on any path', () => {
  const m = { ...laptop(), high_voltage: true };
  const s = { ...emptySuggestion('upcycle'), recipes: [{ id: 'x', uses: ['casing'], opens: [] }] };
  const out = runHooks({ suggestion: s, item, model: m, confirm: { data_wiped: true } });
  assert.equal(out.decision, 'deny');
  assert.equal(out.suggestion.recipes.length, 0);
});

test('fleet: a CSV in Malay gives totals; unknown rows are listed, not guessed', () => {
  const csv = 'No Siri,Jenis,Kuantiti\nA1,Komputer Riba,10\nA2,laptop,5\nA3,"Mesin fotostat, besar",2\nA4,Kerusi,3\n';
  assert.equal(parseCsv(csv).length, 4);
  const r = fleet({ csv });
  assert.equal(r.totals.devices, 15);
  assert.equal(r.totals.mass_kg, Math.round(totalMass(laptop()) * 15 * 10) / 10);
  assert.equal(r.unmatched.rows, 2);
  assert.equal(r.unmatched.devices, 5);
  assert.equal(r.totals.sell.rm_min, null);
  assert.equal(r.totals.what_if_burn.simulation_only, true);
  assert.equal(r.totals.hazards.lithium, 15);
  // The tree comparison is the carbon figure divided by one sourced factor, rounded down.
  const way = r.totals.recovery.put_another_way;
  assert.equal(way.tree_seedlings_10y_min, Math.floor(r.totals.recovery.co2e_avoided_min_kg / way.kg_co2_per_tree));
  assert.equal(way.tree_seedlings_10y_max, Math.floor(r.totals.recovery.co2e_avoided_max_kg / way.kg_co2_per_tree));
  assert.match(way.source, /epa\.gov/);
  assert.throws(() => fleet({ items: [] }), /Send items/);
});

test('fleet: a quantity that cannot be read is listed, never counted as one', () => {
  for (const [given, want] of [['10', 10], [10, 10], ['1,200', 1200], ['1 200', 1200], ['12,345,678', 12345678], ['5.0', 5], ['', 1], [undefined, 1], [null, 1]]) assert.equal(readQuantity(given), want, `${given}`);
  for (const bad of ['-5', -5, '0', 0, 'abc', '2.5', 2.5, '10 unit', '1,20', '1.000', '1e3']) assert.equal(readQuantity(bad), null, `${bad}`);
  const r = fleet({ csv: 'No Siri,Jenis,Kuantiti\nA1,Komputer Riba,"1,200"\nA2,Telefon Bimbit,-5\nA3,Pencetak,abc\nA4,Komputer Riba,3,,\nA5,Komputer Meja,1,200\n' });
  assert.equal(r.totals.devices, 1203);
  assert.deepEqual(r.by_device.map(d => d.model_id), ['laptop']);
  assert.deepEqual(r.unread_quantity, { rows: 3, items: [
    { category: 'Telefon Bimbit', quantity: '-5', asset_id: 'A2' }, { category: 'Pencetak', quantity: 'abc', asset_id: 'A3' }, { category: 'Komputer Meja', quantity: '1,200', asset_id: 'A5' }] });
  assert.equal(r.unmatched.rows, 0);
  // No quantity column at all: one device per row.
  const one = fleet({ csv: 'jenis\nKomputer Riba\nKomputer Riba\n' });
  assert.equal(one.totals.devices, 2);
  assert.equal(one.unread_quantity.rows, 0);
});

const STATED = { laptop: 2.778, 'desktop-pc': 10.472, smartphone: 0.16, 'office-printer': 8.243, 'microwave-oven': 10.599 };

test('device files: masses add up to the source total, every mass has a source, nothing is NaN', () => {
  for (const [id, total] of Object.entries(STATED)) {
    const m = getModel(id);
    assert.equal(m.kind, 'total_loss', id);
    assert.ok(Math.abs(totalMass(m) - total) < 0.001, `${id}: ${totalMass(m)}`);
    for (const l of m.links) {
      if (l.mass_kg == null) assert.equal(l.mass_basis, 'not found', `${id}/${l.name}`);
      else assert.match(l.mass_source, /https:\/\//, `${id}/${l.name}`);
      assert.equal(l.resale_rm, null, 'no price is entered without a checked source');
    }
    const a = assess(m);
    for (const o of a.options) {
      const rows = o.allocation;
      assert.equal(rows.length, m.links.length);
      for (const n of o.numbers) assert.ok(n.value === null || Number.isFinite(n.value), `${id}/${o.option}/${n.id}`);
    }
    for (const n of a.what_if.burn) assert.ok(n.value === null || Number.isFinite(n.value), `${id}/${n.id}`);
  }
});

test('desktop PC: parts with no mass are listed and counted, not weighed', () => {
  const m = getModel('desktop-pc');
  const { numbers } = optionNumbers(m, 'sell_parts');
  assert.equal(val(numbers, 'kept_in_use_kg'), 0);
  assert.equal(val(numbers, 'kept_parts_without_mass'), m.links.filter(l => l.sellable).length);
  assert.ok(assess(m).parts_without_mass.includes('power_supply'));
  assert.ok(!assess(m).options[1].recipes.includes('psu-bench-supply'), 'the power supply is not opened');
  assert.ok(assess(m).options[1].recipes.includes('case-to-mailbox'));
  const up = assess(m).options[1].numbers;
  assert.equal(up.find(n => n.id === 'recovery_co2e_avoided_max').upper_bound, true, 'the kept case has no mass, so its steel is still counted');
  assert.equal(assess(m).options[0].money_back, undefined, 'no claim about money without a price');
});

test('microwave oven: nothing is opened, sold or upcycled', async () => {
  const m = getModel('microwave-oven');
  assert.equal(m.high_voltage, true);
  const a = assess(m);
  assert.deepEqual(a.options[1].recipes, []);
  const s = await aspects.sell_parts({ model: m, item, org_type: 'company' });
  assert.equal(s.parts.length, 0);
  assert.equal(s.links.length, 0);
  assert.match(s.summary, /not opened/);
});

test('fleet: a mixed asset list in Malay and English', () => {
  const r = fleet({ csv: 'jenis,kuantiti\nKomputer Riba,2\nKomputer Meja,3\nTelefon Bimbit,10\nPencetak,1\nKetuhar Gelombang Mikro,1\nLaser printer,4\n', org_type: 'government' });
  assert.equal(r.totals.devices, 17);
  assert.equal(r.unmatched.devices, 4, 'a laser printer is not covered and is not guessed');
  assert.equal(r.by_device.length, 5);
});
