// Numbers shown to a user come from simulate.js (one calculator) and the
// model file. The AI never supplies a number.
import { burnWhatIf } from './simulate.js';

// Burning next to the cost of a repair.
export function burnVsFix(model, fault) {
  return [
    ...burnWhatIf(model),
    ...(fault ? [
      { id: 'fix_cost_rm_min', label: 'Repair part cost, low', value: fault.part_cost_rm[0], unit: 'RM', estimated: !!fault.cost_estimated, source: fault.cost_source },
      { id: 'fix_cost_rm_max', label: 'Repair part cost, high', value: fault.part_cost_rm[1], unit: 'RM', estimated: !!fault.cost_estimated, source: fault.cost_source },
    ] : []),
  ];
}
