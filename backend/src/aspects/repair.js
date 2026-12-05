// Repair aspect. The AI picks fault ids; everything a user acts on
// (steps, links, numbers) is built here from the model file.
import { emptySuggestion } from '../contracts.js';
import { diagnose } from '../llm.js';
import { sparePartLinks, repairHelpLinks } from '../links.js';
import { burnVsFix } from '../numbers.js';
import { repairWorth, worthNumbers } from '../worth.js';

const tag = (arr, extra) => arr.map(x => ({ ...x, ...extra }));

export async function repair({ item, model, text }) {
  const ai = await diagnose({ item, model, text });
  const s = emptySuggestion('repair');
  s.source = ai.source;
  s.suspects = ai.suspects.map(x => ({ fault_id: String(x.fault_id), confidence: Number(x.confidence) || 0 }));
  s.summary = ai.summary; s.ai_summary = true;
  s.questions = [...ai.questions];
  // Anything else the AI sent goes to the hooks to be judged.
  // Trust flags are set by code only, so any the AI wrote are stripped.
  s.patch = (ai.patch || []).map(p => ({ target: p?.target, name: p?.name, field: p?.field, value: p?.value }));
  s.links = (ai.links || []).map(l => ({ label: String(l?.label || ''), url: String(l?.url || '') }));
  return addRepairPlan(s, model);
}

// Steps, model changes, links and numbers for the best known suspect.
// Shared with the agent loop's report_fault tool.
export function addRepairPlan(s, model) {
  // Best suspect that is a real fault; the hooks remove the invented ones.
  const known = s.suspects.find(x => model.faults.some(f => f.id === x.fault_id));
  const fault = model.faults.find(f => f.id === known?.fault_id);
  if (!fault) { s.next_aspect = null; return s; }

  const jointByName = new Map(model.joints.map(j => [j.name, j]));
  const path = model.access[fault.part] || [];
  s.steps = path.map((name, i) => {
    const j = jointByName.get(name);
    return { n: i + 1, joint: j.name, part: j.child, tool: j.tool, fastener: j.fastener, text: j.action, joint_value: j.limits.upper };
  });
  s.steps.push({ n: s.steps.length + 1, joint: null, part: fault.part, tool: null, fastener: null,
    text: `Replace the ${fault.part.replace(/_/g, ' ')} with one of the same rating, then put everything back in reverse order.`, joint_value: null });

  s.patch.push({ target: 'link', name: fault.part, field: 'status', value: 'suspect' });
  s.patch.push({ target: 'link', name: fault.part, field: 'highlight', value: true });
  for (const name of path) s.patch.push({ target: 'joint', name, field: 'value', value: jointByName.get(name).limits.upper });

  const words = `${fault.part.replace(/_/g, ' ')} ${model.category}`;
  s.links.push(...tag([...sparePartLinks(words), ...repairHelpLinks()], { from_template: true }));
  s.numbers.push(...tag([...burnVsFix(model, fault), ...worthNumbers(repairWorth(model, fault))], { from_table: true }));
  s.next_aspect = 'sell'; // if the repair does not work out
  return s;
}
