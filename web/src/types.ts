// Shapes of the backend's responses. Kept loose on purpose: the backend is the source of truth.
export type Figure = {
  id: string; label: string; value: number | null; unit: string;
  estimated?: boolean; source?: string | null; upper_bound?: boolean; note?: string;
};
export type Hazard = { hazard: string; parts: string[]; text: string };
export type Part = {
  name: string; level?: string; material: string; mass_kg: number | null; mass_basis?: string;
  sellable?: boolean; data_bearing?: boolean; do_not_open?: boolean; hazards?: string[]; route?: string;
};
export type RuleEntry = { rule: string; decision: 'approve' | 'rewrite' | 'ask' | 'deny'; reason: string };
export type Recipe = {
  id: string; title: string; uses: string[]; opens: string[]; extra_parts?: string; tools?: string;
  difficulty?: string; safety?: string; output?: string; guide_url?: string | null; checked?: boolean;
};
export type Option = { option: string; label: string; numbers: Figure[]; recipes?: string[] };
export type Note = { text: string; source?: string };
export const words = (s: string) => s.replace(/[_-]/g, ' ');

// Diagnosis agent (backend/src/agent.js) and the 50% rule (backend/src/worth.js).
export type OrgType = 'household' | 'company' | 'government' | 'school' | 'ngo';
export type TraceEntry = {
  n: number; tool: string; why?: string; input?: unknown; result?: unknown; ms?: number; by_user?: boolean;
  rule_decisions?: { rule: string; decision: string; reason: string }[];
};
export type Worth = {
  tier: 'diy_repair' | 'shop_repair' | 'not_worth_fixing' | 'cannot_decide';
  fault_id: string | null; threshold: number; repair_cost_rm: number | null; ratio_pct: number | null;
  headline: string; working: string[]; missing: string[];
  inputs?: { new_price_rm: PriceInput | null; part_cost_rm: PriceInput | null; labour_rm: PriceInput | null; diy_ok: boolean };
};
export type PriceInput = { value: number; source: string; estimated?: boolean };
/** Prices typed for a what-if. Only the ones that were changed are sent. */
export type PriceChanges = { new_price_rm?: number; part_cost_rm?: number; labour_rm?: number };
/** The 50% rule run again with typed prices (backend/src/worth.js, whatIf). `base` is the real verdict, untouched. */
export type WorthWhatIf = { model_id: string; simulation_only: true; base: Worth; changed: Worth; changed_fields: string[]; verdict_changes: boolean };
export type Handover = { to: string; session_id: string; fault_id: string; tier: string; ratio_pct: number | null; reason: string };
export type JobCardData = {
  category: string | null; brand: string | null; model: string | null; symptom: string;
  answers: { question: string; answer: string }[]; part_checks: unknown[]; tools_used: string[]; steps_used: number; reason: string;
};
export type RepairStep = { n: number; part: string | null; tool: string | null; fastener: string | null; text: string };
export type Link = { kind: string; label: string; url: string; from_template?: boolean };
export type ModelPart = { name: string; material: string; mass_kg: number | null; status?: string; highlight?: boolean; route?: string };
export type AgentRun = {
  agent_id: string; session_id: string | null; status: 'waiting_user' | 'done' | 'handoff' | 'running'; mode: string;
  steps_used: number; max_steps: number; waiting_for: 'unplugged' | 'answer' | 'part_photo' | null; question: string | null;
  item: { category: string | null; confidence?: number; notes?: string } | null; model_id: string | null;
  trace: TraceEntry[]; decision: string | null;
  suggestion: { summary: string; steps: RepairStep[]; links: Link[] } | null;
  hook_log: RuleEntry[] | null; model: { category: string; links: ModelPart[] } | null;
  worth: Worth | null; handover: Handover | null; job_card: JobCardData | null;
};

// Upcycle agent, design check and concept image (backend/src/upcycle.js, design-check.js, concept.js).
export type Size = { w: number; h: number; d: number };
export type Inventory = { materials: string[]; tools: string[] };
export type Piece = { id: string; source: 'device_part' | 'material'; ref: string; role: string; qty: number; size_cm?: Size };
export type Design = {
  id: string; revision: number; source: string; title: string; what_it_is: string; size_cm: Size;
  pieces: Piece[]; joints: { id: string; a: string; b: string; fastener: string; tool: string }[]; tools: string[];
  steps: { n: number; text: string; pieces: string[]; tool: string | null; warning: string | null }[];
};
export type Recovery = { part: string; route: string; where: string; link?: Link };
export type UpcycleRun = {
  upcycle_id: string; status: 'waiting_user' | 'design' | string; llm: string; questions: string[]; design: Design | null;
  revisions: number; recovery: Recovery[]; message: string | null;
};
export type CheckResult = { ok: boolean; reasons: { rule: string; item: string; reason: string }[]; warnings: unknown[]; log: { rule: string; decision: string; reason: string }[] };
export type Concept = {
  concept_id: string; version: number; design: Design; sketch_svg: string | null; revisions_left: number;
  image: { state: string; message?: string; prompt?: string; mime?: string; base64?: string; caption?: string };
  revision: { change?: string; state: string; message?: string; summary?: string } | null;
  history: { version: number; change: string | null; summary: string | null; image_state: string; has_image: boolean }[];
};

// One item on the main backend: /api/analyze, then /api/aspect/<name>.
/** What the server says about an item it has no parts file for (backend/src/pipeline.js, unknownItem). */
export type UnknownItem = { known: string[]; steps: { title: string; text: string }[]; law_source: string; link: Link };
export type Analysis = { session_id: string; unknown?: UnknownItem | null; item: { category: string | null; confidence?: number; visible_damage?: string[]; notes?: string; source?: string }; model_id: string | null; kind: string | null; aspects: string[]; message: string | null };
export type Aspect = 'sell_parts' | 'upcycle' | 'recycle' | 'end_of_life';
export type AspectResult = {
  aspect: string; decision: RuleEntry['decision']; hook_log: RuleEntry[];
  model: { category: string; high_voltage?: boolean; links: ModelPart[] };
  overview?: { options: Option[]; comparison_note: string; total_mass_kg: number };
  suggestion: {
    summary: string; links: Link[]; notes?: Note[]; needs_confirm?: string[]; withheld_parts?: string[];
    parts?: { part: string }[]; recipes?: Recipe[]; routes?: { route: string; parts: string[]; mass_kg: number }[];
    numbers?: Figure[]; hazards?: Hazard[];
    procedure?: { methods: string[]; forms: Record<string, string>; deadline: { para: string; text: string } };
  };
};

// Hi3D: picture to 3D model (backend/src/hi3d.js). Every paid job needs the quoted price sent back first.
export type Hi3dQuote = { model: string; resolution: string; textured: boolean; credits: number };
export type Hi3dTask = { kind: string; task_id: string; state: string; url: string | null; cover_url: string | null; credits_consumed: number | null; done: boolean; message?: string };
export type Hi3dUsage = { entries: { at: string; via: string; kind: string; task_id: string; credits: number; output?: string; product?: string }[]; totals: { jobs: number; credits: number } };
