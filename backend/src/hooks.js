// Hooks: every suggestion passes through here before a user sees it.
// The AI proposes; these rules approve, rewrite, ask or deny. Each rule
// writes one line to the log so the decision can be shown and audited.
//
// Decisions, strongest first: deny > ask > rewrite > approve.

import { PATCHABLE } from './contracts.js';
import { isAllowedUrl } from './links.js';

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
    if (!ctx.model.high_voltage || ctx.suggestion.aspect !== 'repair') return null;
    ctx.suggestion.steps = []; ctx.suggestion.patch = [];
    ctx.suggestion.next_aspect = 'recycle';
    ctx.suggestion.summary = 'This appliance holds dangerous voltage even when unplugged. Do not open it. Take it to a repair shop or a collection centre.';
    return { decision: 'deny', reason: 'High-voltage appliance: teardown steps are not allowed.' };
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

export function runHooks({ suggestion, item, model, confirm = {} }) {
  const ctx = { suggestion: structuredClone(suggestion), item, model, confirm };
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
