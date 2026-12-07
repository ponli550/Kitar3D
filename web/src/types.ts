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
export type Piece = { id: string; source: 'device_part' | 'material'; ref: string; role: string; qty: number; size_cm?: Size; rests_on?: string; offset_cm?: { x?: number; y?: number } };
export type Design = {
  id: string; revision: number; source: string; title: string; what_it_is: string; size_cm: Size;
  pieces: Piece[]; joints: { id: string; a: string; b: string; fastener: string; tool: string }[]; tools: string[];
  steps: { n: number; text: string; pieces: string[]; tool: string | null; warning: string | null }[];
  /** The AI reviewer's opinion of this design (backend/src/design-review.js). Null or missing: not reviewed. */
  review?: DesignReviewResult | null;
  /** Stability computed by code (backend/src/stability.js). Missing on designs saved before it existed. */
  stability?: StabilityResult;
};
/** Statics on boxes: masses from the device file (estimates), nothing guessed. Lengths in cm, masses in kg. */
export type StabilityResult =
  | { computed: false; reason: 'held_by_fasteners' | 'no_layout' | 'no_mass' | string; text: string; missing?: string[]; unknown?: string[] }
  | { computed: true; by: string; falls: boolean; mass_kg: number; not_counted: string[]; centre_of_mass_cm: { x: number; y: number; z: number };
      base_cm: { w: number; d: number }; height_cm: number; margin_cm: number; tip_angle_deg: number; push_to_tip_kgf: number; top_piece: string;
      edge_load_to_tip_kg: number | null; larger_than_part: { piece: string; part: string; piece_cm: Size; part_cm: Size }[]; text: string };
export type ReviewScore = 'usefulness' | 'fits_intention' | 'size_fit' | 'stability' | 'buildable';
/** Scores are 1 to 5 from the AI; `verdict` and `low` are worked out by code from the scores (2 or under is low). */
export type DesignReviewResult = {
  verdict: 'good' | 'revise'; low: ReviewScore[]; scores: Record<ReviewScore, number | null>;
  problems: { about: ReviewScore; text: string; fix: string }[]; summary: string;
  by: string; redrafts: number; stated: boolean; kept?: string;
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
/** ILMU calls and tokens as the server recorded them (GET /api/llm/usage). No price: none is sourced. */
export type LlmUsage = { mode: string; recorded: { since: string; calls: number; failed: number; prompt_tokens: number; completion_tokens: number; calls_without_token_count: number; by_model: Record<string, number> } | null; note: string };
/** What the user pays ILMU, as typed: RM for one million tokens in and one million tokens out. Empty means not entered. */
export type TokenPrice = { input: string; output: string };
const typedRm = (v: string | undefined) => { const n = Number(v); return v != null && v.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
/** The ringgit cost of the recorded tokens at the typed prices, or null when a price is missing or nothing is recorded. */
export function aiCostRm(u: LlmUsage | null | undefined, price?: TokenPrice | null): number | null {
  const i = typedRm(price?.input), o = typedRm(price?.output);
  if (!u?.recorded || i === null || o === null) return null;
  return (u.recorded.prompt_tokens * i + u.recorded.completion_tokens * o) / 1e6;
}
/** One line for a cost sheet: what was recorded and, when both token prices are typed, what that costs. It is for the whole server, so it is never added to one product's total. */
export function aiCostLine(u: LlmUsage | null | undefined, price?: TokenPrice | null): string {
  if (!u) return 'ILMU AI calls (the record could not be read)';
  if (!u.recorded) return u.mode === 'ilmu' ? 'ILMU AI calls (none recorded since the server started)' : 'ILMU AI calls (none: the server has no AI key)';
  const r = u.recorded, tokens = r.prompt_tokens + r.completion_tokens, rm = aiCostRm(u, price);
  const base = `ILMU AI: ${r.calls} calls and ${tokens.toLocaleString('en-MY')} tokens recorded for the whole server since ${r.since.slice(0, 10)}`;
  return rm === null ? `${base}, with no price per token entered to turn them into ringgit` : `${base}: RM ${rm.toFixed(2)} at your token prices, for every product together`;
}
/** Whether this browser has signed in to Hi3D with the user's own account (GET /api/hi3d/connect/status). */
export type OwnHi3d = { connected: boolean; connected_at?: string; credits?: number | null; message?: string };
/** One thing the signed-in user made with Hi3D (GET /api/hi3d/connect/history). */
export type OwnCreation = { task_id: string; kind: string; status: string; created_at: string | null; model_page: string | null; can_view: boolean };
export type CatalogueShape = 'cylinder' | 'box' | 'tall_box' | 'flat' | 'small' | 'round' | 'long';
export type CatalogueHazard = { id: string; text: string };
/** A kind of e-waste from the catalogue (backend/data/catalogue.json): warnings and an outline, never a number. */
export type CatalogueType = { id: string; name: string; group: string; shape: CatalogueShape; reuse_whole: boolean; hazards: CatalogueHazard[] };
export type IdeaAddOn = 'plant' | 'paint' | 'rope' | 'legs' | 'hanging' | 'cushion' | 'stationery' | 'hooks' | 'label' | 'shelf';
export type Idea = { title: string; what_it_is: string; steps: string[]; materials: string[]; could_sell: boolean; sell_as: string; add_ons: IdeaAddOn[]; links: Link[] };
/** Upcycle ideas for an item with no parts file (backend/src/ideas.js). The AI invents; code drops or refuses. */
/** Several photos, one idea: what code decided for each photo. */
export type CombineItem = { n: number; name: string | null; confidence: number | null; state: 'allowed' | 'refused' | 'not_recognised' | 'not_read'; reason: string | null; hazards: CatalogueHazard[] };
export type CombinedIdea = Omit<Idea, 'add_ons'> & { uses: number[]; roles: { n: number; becomes: string }[] };
export type Combined = {
  items: CombineItem[]; rules: { id: string; text: string }[]; basis?: string;
  ideas: CombinedIdea[]; dropped: { title: string; rule: string; reason: string }[];
  by: 'ilmu' | 'mock' | 'code'; message: string | null; improved?: boolean;
};

/** Making one chosen combined idea with the user's own Hi3D account: a concept picture, then a 3D model from that picture. */
export type CombineMake = {
  title: string;
  /** The price of the picture, once asked for. */
  pictureQuote: Hi3dQuote | null; picture: Hi3dTask | null;
  /** The price of the 3D model, once asked for. */
  modelQuote: Hi3dQuote | null; model: Hi3dTask | null;
};
export type Making<I> = {
  /** True when this browser is signed in to Hi3D. Without it nothing can be made. */
  ownAccount: boolean; make: CombineMake | null;
  onMake: (idea: I) => void; onSpend: () => void; onModelPrice: () => void; onClose: () => void;
};
export type CombineMaking = Making<CombinedIdea>;
/** The same steps for an idea made from one item. */
export type IdeaMaking = Making<Idea>;

export type Ideas = {
  item: string; by: 'ilmu' | 'mock' | 'code'; type: CatalogueType | null; basis: string; rules: { id: string; text: string }[];
  ideas: Idea[]; dropped: { title: string; rule: string; reason: string }[]; refused: { reason: string; hazards: CatalogueHazard[] } | null; message: string | null;
};
export type UnknownItem = { type?: CatalogueType | null; catalogue?: { size: number; basis: string }; known: string[]; steps: { title: string; text: string }[]; law_source: string; link: Link };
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
export type Hi3dTask = { kind: string; task_id: string; state: string; url: string | null; cover_url: string | null; credits_consumed: number | null; done: boolean; message?: string | null; model_page?: string | null; /** True when Hi3D's link to the file has stopped working. */ expired?: boolean };
export type Hi3dUsage = { entries: { at: string; via: string; kind: string; task_id: string; credits: number; output?: string; product?: string }[]; totals: { jobs: number; credits: number } };
