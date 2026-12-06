// The design reviewer: a second AI call that reads a design which has already passed the code check, and judges what
// code cannot: is it useful, does it do what the user asked for, do the sizes suit the job, would it stand up, can a
// beginner build it. It is given three things: what code decided, the design, and what the user said they wanted.
//
// The reviewer gives scores and names problems. Code reads those scores and decides whether the designer is asked to
// redraft (src/upcycle.js). The review is an opinion: it never changes the code check, and a design that fails the code
// check is never shown, whatever the reviewer says.
import { chatJson } from './llm.js';

export const REVIEW_SCORES = {
  usefulness: 'one clear everyday job a person has',
  fits_intention: 'does what the user asked for, where they want it',
  size_fit: 'the sizes suit the job and the place',
  stability: 'stands or hangs without tipping; heavy low, joints can hold',
  buildable: 'a beginner can build it from the steps with the tools listed',
};
export const SEND_BACK_AT = 2;   // a score at or under this sends the design back
const MAX_PROBLEMS = 4;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const prompt = category => `You are a strict workshop teacher reviewing ONE upcycling design made from a broken ${category}. A program has already checked the safety rules; do not repeat that work and do not ask for any part the program withheld.
You are given: (1) what the program decided, (2) the design, (3) the real sizes of the device parts, taken from the device file, (4) the only materials and tools the builder owns, (5) what the user asked for, (6) what the program computed about stability.
Judge only what the program cannot. Score each from 1 (fails) to 5 (good):
- usefulness: ${REVIEW_SCORES.usefulness}. A thing nobody would use scores 1 or 2.
- fits_intention: ${REVIEW_SCORES.fits_intention}. If the user stated nothing, answer null.
- size_fit: ${REVIEW_SCORES.size_fit}. Compare the design's sizes with the real part sizes and with what it must hold. A piece larger than the part it is cut from, an opening too small or too wide for what it holds, or a whole taller than its parts allow, scores 1 or 2. A part may be turned any way up, so the order of w, h and d is not an error, and a piece cut shorter than its part is fine.
- stability: ${REVIEW_SCORES.stability}. If (6) holds computed figures, answer null: the program has computed it from masses and sizes and you must not second-guess those numbers, though you may use them when judging the other scores. Only if (6) says it was not computed, score it yourself: a heavy or wide part high up on a narrow base, or a load hung from tape alone, scores 1 or 2.
- buildable: ${REVIEW_SCORES.buildable}. A step that skips how two pieces join scores low.
Be hard to please, but fair: this is a home-made object from scrap, held by ties, string and friction, not a shop product. Score 1 or 2 only for a fault that would make it fall over, drop its load, not fit, or be impossible to build as written. A weakness the builder can live with scores 3. A score of 4 or 5 needs a reason you could defend to the builder. Do not praise.
For every score of ${SEND_BACK_AT} or less, give one problem: which score it is about, what is wrong, and one concrete fix. A fix may use only the device parts in (3) and the materials and tools in (4), plus hands. The program rejects anything else, so never suggest glue, epoxy, screws, bolts, nails, wire, drilling, welding or any item or tool that is not in (4), and never a withheld part. If the owned things cannot make it sound, say to make it smaller, lower or simpler instead.
Reply with JSON only: {"scores": {"usefulness": n, "fits_intention": n or null, "size_fit": n, "stability": n or null, "buildable": n}, "problems": [{"about": one of the score names, "text": what is wrong, "fix": what to change}], "summary": one plain sentence}`;

/** Reads the reviewer's answer. Anything that is not a full set of scores is no review at all. */
export function readReview(out, { stabilityByCode = false } = {}) {
  const s = out?.scores;
  if (!s || typeof s !== 'object') return null;
  const scores = {};
  for (const k of Object.keys(REVIEW_SCORES)) {
    const n = s[k];
    // When code has computed stability, the reviewer's own figure for it is thrown away.
    if (k === 'stability' && stabilityByCode) { scores[k] = null; continue; }
    if (k === 'fits_intention' && n == null) { scores[k] = null; continue; }
    if (!Number.isFinite(n)) return null;
    scores[k] = Math.min(5, Math.max(1, Math.round(n)));
  }
  const problems = (Array.isArray(out.problems) ? out.problems : [])
    .map(p => ({ about: Object.hasOwn(REVIEW_SCORES, p?.about) ? p.about : null, text: str(p?.text, 400), fix: str(p?.fix, 400) }))
    .filter(p => p.about && p.text && !(p.about === 'stability' && stabilityByCode)).slice(0, MAX_PROBLEMS);
  const low = Object.entries(scores).filter(([, n]) => n != null && n <= SEND_BACK_AT).map(([k]) => k);
  // Code decides from the scores; the reviewer has no "pass" word of its own to give.
  return { verdict: low.length ? 'revise' : 'good', low, scores, problems, summary: str(out.summary, 240) };
}

/**
 * One review. `checks` is the code check's result for this design, `parts` the device's safe parts with their sizes
 * from the device file, `withheld` the parts code keeps out, `owned` the user's materials and tools, `intention` the user's own words or null.
 * Returns null when the reviewer fails or answers something else: the design then stands unreviewed.
 */
export async function reviewDesign({ category, design, checks, physics, parts, withheld, owned, intention }) {
  const user = [
    `1. What the program decided: ${JSON.stringify({ rules: checks.log.map(l => ({ rule: l.rule, decision: l.decision })), tool_warnings: checks.warnings, parts_withheld_for_recovery: withheld })}`,
    `2. The design: ${JSON.stringify(design)}`,
    `3. Real part sizes from the device file: ${JSON.stringify(parts)}`,
    `4. All the builder owns: ${JSON.stringify({ materials: owned?.materials ?? [], tools: [...(owned?.tools ?? []), 'hands'] })}`,
    `5. What the user asked for: ${intention || 'The user stated nothing. Score fits_intention as null.'}`,
    `6. Stability computed by the program: ${physics?.computed ? JSON.stringify(physics) : `Not computed. ${physics?.text ?? ''} Score stability yourself.`}`,
  ].join('\n');
  try { return readReview(await chatJson([{ role: 'system', content: prompt(category) }, { role: 'user', content: user }], { temperature: 0 }), { stabilityByCode: !!physics?.computed }); }
  catch { return null; }
}
