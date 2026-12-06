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

type RunLike = { status: string; waiting_for: string | null; decision: string | null; item: { category: string | null } | null;
  worth: { tier: string; headline: string } | null; handover: unknown; job_card: unknown };

/** Marks the diagnosis diagram from one agent response. Every state is read from the response; nothing is assumed. */
export function diagnosisRows(run: RunLike | null, busy = false): FlowNode[][] {
  if (!run) return withStates(diagnosisFlow, busy ? { input: 'done', diagnosis: 'running' } : {});
  const s: Record<string, FlowState> = { input: 'done' };
  const r: Record<string, string> = {};
  if (run.item?.category) r.input = `Item: ${run.item.category}`;
  const asking = run.status === 'waiting_user' && run.waiting_for !== 'unplugged';
  s.diagnosis = busy || asking ? 'running' : 'done';
  if (run.job_card) Object.assign(s, { rules: 'skipped', diy: 'skipped', shop: 'skipped', 'not-worth': 'skipped', teardown: 'skipped', 'job-card': 'done', upcycle: 'skipped' });
  if (run.worth) {
    s.rules = 'done'; r.rules = run.worth.headline;
    const tier = run.worth.tier;
    s.diy = tier === 'diy_repair' ? 'done' : 'skipped';
    s.shop = tier === 'shop_repair' ? 'done' : 'skipped';
    s['not-worth'] = tier === 'not_worth_fixing' ? 'done' : 'skipped';
    s.teardown = tier !== 'diy_repair' ? 'skipped' : run.decision === 'approve' ? 'done' : 'running';
    if (s.teardown === 'done') r.teardown = 'Steps are shown as text with a parts schematic. No 3D model exists yet.';
    s['job-card'] = tier === 'shop_repair' ? 'done' : 'skipped';
    s.upcycle = run.handover ? 'running' : 'skipped';
  }
  return withStates(diagnosisFlow, s, r);
}

export type UpcycleStage = 'inventory' | 'questions' | 'design' | 'refused' | 'concept' | 'approved';
const BEFORE: Record<string, FlowState> = { 'not-worth': 'done', electrical: 'done', safe: 'done' };
/** Marks the upcycling diagram. The check and the picture are marked done only when the backend said so. */
export function upcycleRows(stage: UpcycleStage, facts: { checked?: boolean; imageState?: string; imageMessage?: string; hi3d?: 'none' | 'running' | 'done' | 'failed' } = {}): FlowNode[][] {
  const s: Record<string, FlowState> = { ...BEFORE, inventory: stage === 'inventory' ? 'running' : 'done' };
  const r: Record<string, string> = {};
  if (stage === 'questions') s.agent = 'running';
  if (['design', 'refused', 'concept', 'approved'].includes(stage)) { s.agent = 'done'; s.check = stage === 'refused' ? 'denied' : facts.checked ? 'done' : 'running'; }
  if (stage === 'refused') Object.assign(s, { concept: 'skipped', review: 'skipped', hi3d: 'skipped', steps: 'skipped' });
  if (stage === 'concept' || stage === 'approved') {
    // No picture service on this site is not a failure of the design: the step is marked as not available, not stopped.
    s.concept = facts.imageState === 'ready' ? 'done' : facts.imageState === 'unavailable' ? 'off' : 'denied';
    if (facts.imageState !== 'ready' && facts.imageMessage) r.concept = facts.imageMessage;
    s.review = stage === 'approved' ? 'done' : 'running';
  }
  if (stage === 'approved') {
    s.steps = 'done';
    s.hi3d = facts.hi3d === 'done' ? 'done' : facts.hi3d === 'running' ? 'running' : facts.hi3d === 'failed' ? 'denied' : 'idle';
    if (s.hi3d === 'idle') r.hi3d = 'Waiting for your decision. No Hi3D job has been run.';
  }
  return withStates(upcycleFlow, s, r);
}
