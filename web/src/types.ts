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
