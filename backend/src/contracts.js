// The two shapes every part of the pipeline agrees on.
//
// item.json        what the vision step saw in the photo
// suggestion.json  what an aspect proposes; the hooks check it before anyone sees it

export const ASPECTS = ['repair', 'sell', 'sell_parts', 'upcycle', 'recycle', 'end_of_life'];

// end_of_life is a what-if simulation. It is never recommended and nothing hands over to it.
export const NEVER_RECOMMENDED = ['end_of_life', 'burn', 'landfill'];
export const ROUTES = ['reuse', 'metal', 'plastic', 'hazardous', 'energy'];

// Fields the AI is allowed to change on a part or a joint. Anything else is denied.
export const PATCHABLE = { link: ['status', 'highlight'], joint: ['value'] };

function fail(errors, msg) { errors.push(msg); }

export function validateItem(item) {
  const errors = [];
  if (!item || typeof item !== 'object') return ['item is not an object'];
  if (typeof item.category !== 'string' || !item.category) fail(errors, 'category missing');
  if (typeof item.confidence !== 'number' || item.confidence < 0 || item.confidence > 1) fail(errors, 'confidence must be 0..1');
  for (const k of ['brand', 'model']) if (item[k] != null && typeof item[k] !== 'string') fail(errors, `${k} must be a string or null`);
  if (!Array.isArray(item.visible_damage)) fail(errors, 'visible_damage must be an array');
  return errors;
}

export function validateSuggestion(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return ['suggestion is not an object'];
  if (!ASPECTS.includes(s.aspect)) fail(errors, `aspect must be one of ${ASPECTS.join(', ')}`);
  if (typeof s.summary !== 'string') fail(errors, 'summary missing');
  if (!Array.isArray(s.suspects)) fail(errors, 'suspects must be an array');
  if (!Array.isArray(s.patch)) fail(errors, 'patch must be an array');
  if (!Array.isArray(s.steps)) fail(errors, 'steps must be an array');
  if (!Array.isArray(s.questions)) fail(errors, 'questions must be an array');
  if (!Array.isArray(s.links)) fail(errors, 'links must be an array');
  if (!Array.isArray(s.numbers)) fail(errors, 'numbers must be an array');
  for (const p of s.patch || []) {
    if (!['link', 'joint'].includes(p.target)) fail(errors, `patch target ${p.target} unknown`);
    if (typeof p.name !== 'string' || typeof p.field !== 'string') fail(errors, 'patch needs name and field');
  }
  return errors;
}

export function emptySuggestion(aspect) {
  return { aspect, summary: '', suspects: [], patch: [], steps: [], questions: [], links: [], numbers: [], next_aspect: null };
}
