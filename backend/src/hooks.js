// Hooks: every suggestion passes through here before a user sees it.
// The AI proposes; these rules approve, rewrite, ask or deny. Each rule
// writes one line to the log so the decision can be shown and audited.
//
// Decisions, strongest first: deny > ask > rewrite > approve.

import { PATCHABLE, NEVER_RECOMMENDED } from './contracts.js';
import { isAllowedUrl } from './links.js';
import { checkDesign } from './design-check.js';

const STATUSES = ['ok', 'suspect', 'faulty', 'removed', 'replaced'];
const RANK = { approve: 0, rewrite: 1, ask: 2, deny: 3 };
const MIN_ITEM_CONFIDENCE = 0.6;
const URL_RE = /(https?:\/\/|www\.)\S+/gi;
// A number followed by a unit is a claim. Claims come from the table, not from the AI.
const CLAIM_RE = /(RM\s?\d[\d,.]*|\d[\d,.]*\s?(kwh|kg|ringgit|years?|tahun|hours?|jam|%|watts?|w\b|volts?|v\b))/gi;

const rules = [
  // The AI may only name faults that exist in the model file.
  function knownFaultsOnly(ctx) {
    const known = new Set(ctx.model.faults.map(f => f.id));
    const bad = ctx.suggestion.suspects.filter(s => !known.has(s.fault_id));
    if (!bad.length) return null;
    ctx.suggestion.suspects = ctx.suggestion.suspects.filter(s => known.has(s.fault_id));
    if (!ctx.suggestion.suspects.length) ctx.suggestion.steps = [];
    return { decision: 'rewrite', reason: `Removed fault ids that are not in the model file: ${bad.map(b => b.fault_id).join(', ')}` };
  },

  // Appliances with dangerous stored energy are never opened by a user.
  function noHighVoltageTeardown(ctx) {
    const s = ctx.suggestion;
    if (!ctx.model.high_voltage) return null;
    if (s.aspect !== 'repair' && !s.steps.length && !(s.recipes || []).length && !s.design) return null;
    s.steps = []; s.patch = [];
    if (s.recipes) s.recipes = [];
    if (s.design) s.design = null;
    s.next_aspect = 'recycle';
    s.summary = 'This appliance holds dangerous voltage even when unplugged. Do not open it. Hand it whole to a technician or a licensed recovery facility.';
    return { decision: 'deny', reason: 'High-voltage appliance: no teardown steps or recipes are shown.' };
  },

  // Not sure what the item is: ask, do not guess.
  function confidentItem(ctx) {
    if (ctx.item.confidence >= MIN_ITEM_CONFIDENCE) return null;
    ctx.suggestion.steps = []; ctx.suggestion.patch = [];
    ctx.suggestion.questions.unshift('I am not sure what this item is. What is it, and is there a brand or model label?');
    return { decision: 'ask', reason: `Item confidence ${ctx.item.confidence} is below ${MIN_ITEM_CONFIDENCE}.` };
  },

  // No teardown step is shown until the user confirms the plug is out.
  function unplugFirst(ctx) {
    if (!ctx.suggestion.steps.length || ctx.confirm.unplugged === true) return null;
    ctx.suggestion.withheld_steps = ctx.suggestion.steps.length;
    ctx.suggestion.steps = [];
    ctx.suggestion.patch = ctx.suggestion.patch.filter(p => p.target !== 'joint');
    ctx.suggestion.questions.unshift('Is the plug out of the wall socket? Confirm before any step is shown.');
    ctx.suggestion.needs_confirm = ['unplugged'];
    return { decision: 'ask', reason: 'Teardown steps withheld until the user confirms the appliance is unplugged.' };
  },

  // Links come from templates in code. Anything else is dropped.
  function templateLinksOnly(ctx) {
    const s = ctx.suggestion;
    const bad = s.links.filter(l => !l.from_template || !isAllowedUrl(l.url));
    const inText = [s.summary, ...s.steps.map(x => x.text || ''), ...s.questions].some(t => new RegExp(URL_RE.source, 'i').test(t));
    if (!bad.length && !inText) return null;
    s.links = s.links.filter(l => l.from_template && isAllowedUrl(l.url));
    s.summary = s.summary.replace(URL_RE, '').trim();
    s.questions = s.questions.map(q => q.replace(URL_RE, '').trim()).filter(Boolean);
    return { decision: 'rewrite', reason: `Removed ${bad.length} link(s) not built from a template${inText ? ' and URLs written in text' : ''}.` };
  },

  // Numbers come from the sourced table. The AI's text may not state prices or measurements.
  function sourcedNumbersOnly(ctx) {
    const s = ctx.suggestion;
    const reasons = [];
    const bad = s.numbers.filter(n => !n.from_table || !n.source);
    if (bad.length) { s.numbers = s.numbers.filter(n => n.from_table && n.source); reasons.push(`removed ${bad.length} number(s) with no source`); }
    if (s.ai_summary && new RegExp(CLAIM_RE.source, 'i').test(s.summary)) {
      const fault = ctx.model.faults.find(f => f.id === s.suspects[0]?.fault_id);
      s.summary = fault ? fault.description : '';
      reasons.push('replaced an AI summary that stated a price or measurement');
    }
    return reasons.length ? { decision: 'rewrite', reason: `Numbers: ${reasons.join('; ')}.` } : null;
  },

  // The AI may change only status, highlight and joint value, on parts that exist, inside limits.
  function patchAllowedFieldsOnly(ctx) {
    const links = new Map(ctx.model.links.map(l => [l.name, l]));
    const joints = new Map(ctx.model.joints.map(j => [j.name, j]));
    const dropped = [];
    ctx.suggestion.patch = ctx.suggestion.patch.filter(p => {
      const why =
        !PATCHABLE[p.target] ? `unknown target ${p.target}` :
        !PATCHABLE[p.target].includes(p.field) ? `${p.target}.${p.field} is not editable` :
        p.target === 'link' && !links.has(p.name) ? `no part named ${p.name}` :
        p.target === 'joint' && !joints.has(p.name) ? `no joint named ${p.name}` :
        p.field === 'status' && !STATUSES.includes(p.value) ? `status ${p.value} not allowed` :
        p.field === 'highlight' && typeof p.value !== 'boolean' ? 'highlight must be true or false' :
        p.field === 'value' && (typeof p.value !== 'number' || p.value < joints.get(p.name).limits.lower || p.value > joints.get(p.name).limits.upper) ? `joint value ${p.value} is outside its limits` :
        null;
      if (why) dropped.push(why);
      return !why;
    });
    return dropped.length ? { decision: 'rewrite', reason: `Dropped ${dropped.length} model change(s): ${dropped.join('; ')}.` } : null;
  },

  // Flame-retardant plastic is never sent to burning.
  function noBurningFlameRetardant(ctx) {
    const routes = ctx.suggestion.routes || [];
    const fr = new Set(ctx.model.links.filter(l => /FR/i.test(l.marking || '')).map(l => l.name));
    let moved = 0;
    for (const r of routes) {
      if (r.route !== 'energy') continue;
      const before = r.parts.length;
      const keep = r.parts.filter(p => !fr.has(p));
      moved += before - keep.length; r.parts = keep;
    }
    return moved ? { decision: 'rewrite', reason: `Took ${moved} flame-retardant part(s) out of the burning route.` } : null;
  },

  // Burning and landfill are shown as a simulation only. Nothing recommends them or hands over to them.
  function neverRecommendBurnOrLandfill(ctx) {
    const s = ctx.suggestion; const fixed = [];
    if (NEVER_RECOMMENDED.includes(s.next_aspect)) { s.next_aspect = 'recycle'; fixed.push('hand-over changed to licensed recovery'); }
    if (Array.isArray(s.recommended_paths)) {
      const n = s.recommended_paths.length;
      s.recommended_paths = s.recommended_paths.filter(p => !NEVER_RECOMMENDED.includes(p));
      if (s.recommended_paths.length !== n) fixed.push('removed from the recommended paths');
    }
    if (s.aspect === 'end_of_life' && (s.simulation_only !== true || s.recommended !== false)) {
      s.simulation_only = true; s.recommended = false; fixed.push('marked as simulation only');
    }
    if (s.aspect !== 'end_of_life' && /\b(burn it|incinerate it|bakar|landfill it|throw it away|buang sahaja)\b/i.test(s.summary) && s.ai_summary) {
      s.summary = ''; fixed.push('removed an AI summary that advised burning or dumping');
    }
    return fixed.length ? { decision: 'rewrite', reason: `Burn and landfill are never recommended: ${fixed.join('; ')}.` } : null;
  },

  // Parts marked do-not-open (battery packs, power supplies, magnetrons) are never taken apart.
  function doNotOpenParts(ctx) {
    const s = ctx.suggestion;
    const sealed = new Set(ctx.model.links.filter(l => l.do_not_open).map(l => l.name));
    if (!sealed.size) return null;
    const out = [];
    if (s.recipes) {
      const bad = s.recipes.filter(r => (r.opens || []).some(p => sealed.has(p)));
      s.recipes = s.recipes.filter(r => !bad.includes(r));
      if (bad.length) out.push(`removed recipe(s) that open a sealed part: ${bad.map(r => r.id).join(', ')}`);
    }
    const badSteps = s.steps.filter(st => st.opens && sealed.has(st.opens));
    if (badSteps.length) { s.steps = s.steps.filter(st => !badSteps.includes(st)); out.push(`removed ${badSteps.length} step(s) that open a sealed part`); }
    return out.length ? { decision: 'rewrite', reason: `Do-not-open parts: ${out.join('; ')}.` } : null;
  },

  // An upcycle design is checked by code before any image or 3D model is made from it:
  // owned materials and tools only, no electrical parts, no opening a do-not-open part.
  // A rejected design is taken out and its reasons go back to the agent.
  function checkedDesignOnly(ctx) {
    const s = ctx.suggestion;
    if (!s.design) return null;
    const r = checkDesign(s.design, { model: ctx.model, inventory: ctx.inventory });
    s.design_check = { ok: r.ok, reasons: r.reasons };
    if (r.ok) return null;
    s.rejected_design = s.design;
    s.design = null;
    return { decision: 'deny', reason: `Design rejected: ${r.reasons.map(x => x.reason).join(' ')}` };
  },

  // A drive leaves the organisation only after it has been wiped.
  function wipeDataFirst(ctx) {
    const s = ctx.suggestion;
    const drives = new Set(ctx.model.links.filter(l => l.data_bearing).map(l => l.name));
    if (!drives.size || ctx.confirm.data_wiped === true) return null;
    let held = 0;
    if (s.parts) { const n = s.parts.length; s.parts = s.parts.filter(p => !drives.has(p.part)); held += n - s.parts.length; }
    if (s.recipes) { const n = s.recipes.length; s.recipes = s.recipes.filter(r => !r.uses.some(p => drives.has(p))); held += n - s.recipes.length; }
    if (s.links.length) s.links = s.links.filter(l => ![...drives].some(d => l.label?.includes(d.replace(/_/g, ' '))));
    if (!held) return null;
    s.withheld_parts = [...drives];
    s.needs_confirm = [...new Set([...(s.needs_confirm || []), 'data_wiped'])];
    s.questions.unshift('Has the storage drive been wiped under your data policy? Until you confirm, it is kept out of the list.');
    return { decision: 'ask', reason: `Storage held back until the user confirms it is wiped: ${[...drives].join(', ')}.` };
  },

  // When the model file says the repair costs more than it is worth, do not show a repair.
  function repairWorthIt(ctx) {
    if (ctx.suggestion.aspect !== 'repair') return null;
    const fault = ctx.model.faults.find(f => f.id === ctx.suggestion.suspects[0]?.fault_id);
    if (!fault || fault.verdict === 'repair') return null;
    ctx.suggestion.steps = [];
    ctx.suggestion.patch = ctx.suggestion.patch.filter(p => p.target !== 'joint');
    ctx.suggestion.next_aspect = fault.verdict;
    ctx.suggestion.needs_confirm = [];
    ctx.suggestion.questions = ctx.suggestion.questions.filter(q => !q.startsWith('Is the plug out'));
    return { decision: 'deny', reason: `Fault ${fault.id}: the model file marks this repair as not worth it, handing over to ${fault.verdict}.` };
  },
];

export function runHooks({ suggestion, item, model, confirm = {}, inventory = {} }) {
  const ctx = { suggestion: structuredClone(suggestion), item, model, confirm, inventory };
  const log = [];
  let decision = 'approve';
  for (const rule of rules) {
    const r = rule(ctx);
    log.push({ rule: rule.name, decision: r ? r.decision : 'approve', reason: r ? r.reason : 'ok' });
    if (r && RANK[r.decision] > RANK[decision]) decision = r.decision;
  }
  delete ctx.suggestion.ai_summary;
  return { decision, suggestion: ctx.suggestion, log };
}

// Applies an approved patch to a copy of the model. Only reached after the hooks.
export function applyPatch(model, patch) {
  const out = structuredClone(model);
  for (const p of patch) {
    const list = p.target === 'link' ? out.links : out.joints;
    const target = list.find(x => x.name === p.name);
    if (target && PATCHABLE[p.target]?.includes(p.field)) target[p.field] = p.value;
  }
  return out;
}
