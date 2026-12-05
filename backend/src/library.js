// Loads appliance models (parts, joints, faults) and the table of sourced numbers.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');

export const factors = JSON.parse(readFileSync(path.join(DATA, 'factors.json'), 'utf8'));

const models = new Map();
for (const f of readdirSync(path.join(DATA, 'library'))) {
  if (!f.endsWith('.parts.json')) continue;
  const m = JSON.parse(readFileSync(path.join(DATA, 'library', f), 'utf8'));
  models.set(m.id, m);
}

export function listModels() {
  return [...models.values()].map(m => ({ id: m.id, category: m.category, is_category_template: !!m.is_category_template }));
}

export function getModel(id) {
  const m = models.get(id);
  return m ? structuredClone(m) : null;
}

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Category names the vision step may answer with.
export function categories() { return [...models.values()].filter(m => m.is_category_template).map(m => m.category); }

// Exact model first, then the template for the category.
export function matchModel(item) {
  const cat = norm(item.category);
  for (const m of models.values()) {
    if (item.model && m.model && m.model.toLowerCase() === item.model.toLowerCase()) return { model: structuredClone(m), match: 'exact' };
  }
  for (const m of models.values()) {
    if (m.is_category_template && cat && [m.category, ...(m.aliases || [])].map(norm).includes(cat)) return { model: structuredClone(m), match: 'category' };
  }
  return { model: null, match: 'none' };
}

export const DATA_DIR = DATA;
