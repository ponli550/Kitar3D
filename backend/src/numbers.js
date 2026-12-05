// Numbers shown to a user are computed here from the parts file and the sourced
// table. The AI never supplies a number.
import { factors } from './library.js';

const PLASTICS = ['PP', 'ABS', 'PC', 'PC+ABS', 'PS', 'HIPS'];

function isFlameRetardant(link) { return /FR/i.test(link.marking || ''); }

// What you would get from burning the plastic, next to what a repair costs.
export function burnVsFix(model, fault) {
  const burn = factors.burn;
  let mj = 0, kg = 0, frKg = 0, anyEstimatedMass = false;
  for (const l of model.links) {
    if (!PLASTICS.includes(l.material)) continue;
    if (isFlameRetardant(l)) { frKg += l.mass_kg; continue; } // must not be burned
    const hv = burn.heating_value_mj_per_kg[l.material] ?? burn.heating_value_mj_per_kg.default_plastic;
    mj += l.mass_kg * hv; kg += l.mass_kg;
    if (l.mass_estimated) anyEstimatedMass = true;
  }
  const kwh = mj * burn.plant_efficiency / 3.6;
  const hours = model.rated_power_w ? (kwh * 1000) / model.rated_power_w : null;
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  return [
    { id: 'burn_energy_kwh', label: 'Electricity from burning the plastic', value: round(kwh), unit: 'kWh', estimated: true, source: burn.source },
    { id: 'burn_run_hours', label: 'Hours that would run this appliance', value: hours == null ? null : Math.round(hours), unit: 'hours', estimated: true, source: burn.source },
    { id: 'burn_co2_kg', label: 'CO2 released by burning it', value: round(kg * burn.co2_kg_per_kg_plastic), unit: 'kg CO2', estimated: true, source: burn.source },
    { id: 'burnable_plastic_kg', label: 'Plastic that could be burned', value: round(kg, 2), unit: 'kg', estimated: anyEstimatedMass, source: 'Part masses in the model file' },
    { id: 'flame_retardant_plastic_kg', label: 'Flame-retardant plastic left out (must not be burned)', value: round(frKg, 2), unit: 'kg', estimated: anyEstimatedMass, source: 'Part markings in the model file' },
    ...(fault ? [
      { id: 'fix_cost_rm_min', label: 'Repair part cost, low', value: fault.part_cost_rm[0], unit: 'RM', estimated: !!fault.cost_estimated, source: fault.cost_source },
      { id: 'fix_cost_rm_max', label: 'Repair part cost, high', value: fault.part_cost_rm[1], unit: 'RM', estimated: !!fault.cost_estimated, source: fault.cost_source },
    ] : []),
  ];
}
