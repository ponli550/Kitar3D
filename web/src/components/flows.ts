import type { FlowNode, FlowState } from './FlowDiagram';

// The two workflows as designed by the team. Labels describe the design; no run data is in here.
export const diagnosisFlow: FlowNode[][] = [
  [{ id: 'input', label: 'Photo and symptom', detail: 'Malay or English', kind: 'io' }],
  [{ id: 'diagnosis', label: 'Diagnosis agent', detail: 'Picks the next tool and loops. Repeats until confident, max 8 steps', kind: 'ai', tools: ['Identify the item', 'Ask the user', 'Check a part photo'] }],
  [{ id: 'rules', label: 'Rules in code', detail: 'Repair cost ÷ new price, safe to DIY?', kind: 'code' }],
  [
    { id: 'diy', label: 'DIY repair', detail: 'Safe part, under 50%', kind: 'code' },
    { id: 'shop', label: 'Shop repair', detail: 'Under 50% with labour', kind: 'code' },
    { id: 'not-worth', label: 'Not worth fixing', detail: '50% or more', kind: 'code' },
  ],
  [
    { id: 'teardown', label: '3D teardown guide', kind: 'io' },
    { id: 'job-card', label: 'Job card to shop', kind: 'io' },
    { id: 'upcycle', label: 'Upcycle agent', kind: 'io' },
  ],
];

export const upcycleFlow: FlowNode[][] = [
  [{ id: 'not-worth', label: 'Not worth fixing', kind: 'io' }],
  [
    { id: 'electrical', label: 'Electrical parts', detail: 'Scrap buyer, e-waste', kind: 'code' },
    { id: 'safe', label: 'Safe parts', detail: 'Parts with no electrical function', kind: 'io' },
    { id: 'inventory', label: 'User inventory', detail: 'Materials and tools', kind: 'io' },
  ],
  [{ id: 'agent', label: 'Upcycle agent', detail: 'Asks, designs, revises', kind: 'ai', tools: ['Ask preferences', 'Write design JSON', 'Revise the design'] }],
  [{ id: 'check', label: 'Check design', detail: 'Owned items only, no electrical parts', kind: 'code' }],
  [{ id: 'concept', label: '2D concept image', detail: 'Prompt built from design JSON', kind: 'ai' }],
  [{ id: 'review', label: 'Vision check and user review', detail: 'Changes loop back to the agent', kind: 'ai' }],
  [
    { id: 'hi3d', label: 'Hi3D image to 3D', detail: 'Once, after approval', kind: 'io' },
    { id: 'steps', label: 'Steps and recipe', detail: 'Built from design JSON', kind: 'code' },
  ],
];

/** Marks nodes by id; everything not named keeps its state. */
export const withStates = (rows: FlowNode[][], states: Record<string, FlowState>, results: Record<string, string> = {}): FlowNode[][] =>
  rows.map(r => r.map(n => ({ ...n, state: states[n.id] ?? n.state, result: results[n.id] ?? n.result })));
