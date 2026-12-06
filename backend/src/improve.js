// The improver: a second look at a first draft of ideas. The first call is free to be inventive; this call is a strict
// workshop teacher who asks of each idea "would it stand up, would anyone want it, can a beginner build it" and rewrites
// it. It only changes how good the ideas are. What is allowed is still decided by code afterwards, on the rewritten text.
import { chatJson } from './llm.js';

const teacher = (context, shape) => `You are a strict workshop teacher and product designer reviewing a first draft of upcycling ideas.
${context}
For each idea ask:
1. Would it stand up? Heavy things low, light things high, nothing balanced on a curved or narrow surface, every joint something glue, rope or cable ties can hold.
2. Would someone want it? It needs one clear job a person has every day, and a shape that suits the job.
3. Can a beginner build it in an afternoon from the steps as written?
4. Is each item there because its shape does something, not just to use it up?
Then rewrite. Keep what is clever, fix what fails, and replace an idea that cannot be fixed with a better one of your own. Fewer items used well beats every item used badly. Make titles short and plain enough to say out loud. Make each step one concrete action with where and how it joins.
The hard rules of the draft still hold; an idea that breaks one is thrown away by a program after you.
Reply with JSON only, in the same shape as the draft: ${shape}
Return the same number of ideas as the draft.`;

/** Returns improved ideas, or the draft unchanged when the second call fails: a slow or broken improver never loses the draft. */
export async function improve({ draft, context, shape }) {
  if (!Array.isArray(draft) || !draft.length) return { ideas: draft ?? [], improved: false };
  try {
    const out = await chatJson([{ role: 'system', content: teacher(context, shape) }, { role: 'user', content: `The draft:\n${JSON.stringify({ ideas: draft })}` }], { temperature: 0.4 });
    const ideas = Array.isArray(out?.ideas) && out.ideas.length ? out.ideas.slice(0, 8) : null;
    return ideas ? { ideas, improved: true } : { ideas: draft, improved: false };
  } catch { return { ideas: draft, improved: false }; }
}
