// Diagnosis agent loop (issue #3) against a local stand-in for ILMU that
// returns scripted tool calls, including bad ones. This proves the loop and
// its rules; it does not prove the real model picks good tools.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

let script = [];        // replies to tool-calling requests, in order
let verdicts = [];      // replies to part-photo checks, in order
let perceived = {};     // reply to the identify step
const toolRequests = [];

const FAN = { category: 'standing fan', brand: null, model: null, confidence: 0.9, visible_damage: [], notes: '' };
const tc = (name, args, id = `call_${Math.random().toString(36).slice(2, 8)}`) =>
  ({ id, type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) } });
const calls = (...tcs) => ({ content: null, tool_calls: tcs });
const text = content => ({ content });

const stub = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => (body += c)).on('end', () => {
    const j = JSON.parse(body);
    const sys = String(j.messages[0].content);
    let message;
    if (j.tools) { toolRequests.push(j); message = script.shift() || text('I am done.'); }
    else if (sys.includes('from a photo')) message = text(JSON.stringify(perceived));
    else if (sys.includes('close photo of one part')) message = text(JSON.stringify(verdicts.shift() || { verdict: 'unclear', seen: '' }));
    else if (sys.includes('You match a symptom')) message = text(JSON.stringify({ suspects: [{ fault_id: 'capacitor_failed', confidence: 0.7 }], summary: 'Likely the capacitor.', questions: [] }));
    else message = text('{}');
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message }] }));
  });
});

let startAgent, replyAgent, runAspect;
before(async () => {
  await new Promise(r => stub.listen(0, r));
  process.env.ILMU_API_KEY = 'sk-test';
  process.env.ILMU_BASE_URL = `http://localhost:${stub.address().port}/v1`;
  ({ startAgent, replyAgent } = await import('../src/agent.js'));
  ({ runAspect } = await import('../src/pipeline.js'));
});
after(() => stub.close());
beforeEach(() => { script = []; verdicts = []; perceived = { ...FAN }; toolRequests.length = 0; });

test('agent: a fan photo and a symptom give a trace of steps and a fault', async () => {
  script = [
    calls(tc('identify_appliance', { why: 'See what the item is.' })),
    calls(tc('check_part_photo', { why: 'A hum with no spin points at the capacitor; check it.', part: 'capacitor' })),
    calls(tc('report_fault', { why: 'The capacitor top is bulging.', fault_id: 'capacitor_failed', confidence: 0.9, summary: 'The start capacitor has failed.' })),
  ];
  verdicts = [{ verdict: 'confirmed', seen: 'The capacitor top is bulging.' }];

  let v = await startAgent({ photo: 'data:image/png;base64,AAAA', text: 'motor dengung tapi tak berpusing' });
  assert.equal(v.mode, 'agent');
  assert.equal(v.status, 'waiting_user');
  assert.equal(v.waiting_for, 'part_photo');
  assert.equal(v.part, 'capacitor');
  assert.match(v.question, /Unplug/);

  v = await replyAgent({ agent_id: v.agent_id, photo: 'BBBB', mime: 'image/jpeg' });
  assert.equal(v.status, 'waiting_user', 'steps are still held until the plug is out');
  assert.equal(v.waiting_for, 'unplugged');
  assert.equal(v.suggestion.steps.length, 0);

  v = await replyAgent({ agent_id: v.agent_id, unplugged: true });
  assert.equal(v.status, 'done');
  assert.equal(v.decision, 'approve');
  assert.equal(v.suggestion.suspects[0].fault_id, 'capacitor_failed');
  assert.equal(v.suggestion.worth.tier, 'diy_repair');
  assert.equal(v.worth.headline, 'Fixing it yourself costs 12% of a new standing fan.');
  assert.equal(v.handover, null);
  assert.ok(v.suggestion.steps.length > 0);
  assert.equal(v.model.links.find(l => l.name === 'capacitor').status, 'faulty', 'the part check marked the twin');

  assert.deepEqual(v.trace.map(t => t.tool), ['identify_appliance', 'check_part_photo', 'report_fault', 'confirm_unplugged']);
  for (const t of v.trace) for (const k of ['n', 'tool', 'why', 'input', 'result', 'model_change', 'rule_decisions', 'ms']) assert.ok(k in t, `${t.tool} has ${k}`);
  assert.equal(v.trace[1].result.verdict, 'confirmed');
  assert.deepEqual(v.trace[1].input, { part: 'capacitor' });
  assert.ok(v.trace[2].rule_decisions.some(d => d.rule === 'unplugFirst' && d.decision === 'ask'));
  assert.equal(v.steps_used, 3);

  // Request shape: tools offered, and each result goes back under its tool_call_id.
  const last = toolRequests.at(-1);
  assert.deepEqual(last.tools.map(t => t.function.name), ['identify_appliance', 'ask_user', 'check_part_photo', 'report_fault', 'handoff']);
  assert.equal(last.tool_choice, 'auto');
  const toolMsgs = last.messages.filter(m => m.role === 'tool');
  assert.equal(toolMsgs.length, 2);
  assert.equal(JSON.parse(toolMsgs[1].content).verdict, 'confirmed');

  // The agent opened a normal session, so the other aspects work on the same item.
  const sell = await runAspect('sell', { session_id: v.session_id });
  assert.equal(sell.decision, 'approve');
});

test('agent: an unclear symptom produces a question to the user', async () => {
  script = [
    calls(tc('identify_appliance', { why: 'See what the item is.' })),
    calls(tc('ask_user', { why: '"Rosak" does not say what is wrong.', question: 'Apa jadi bila suis dihidupkan?' })),
  ];
  let v = await startAgent({ photo: 'AAAA', text: 'kipas rosak' });
  assert.equal(v.status, 'waiting_user');
  assert.equal(v.waiting_for, 'answer');
  assert.equal(v.question, 'Apa jadi bila suis dihidupkan?');
  assert.equal(v.suggestion, null, 'no answer is given before the question is answered');
  assert.equal(v.steps_used, 2);

  script = [calls(tc('report_fault', { why: 'Smell and smoke point at the motor.', fault_id: 'motor_coil_burnt', confidence: 0.8 }))];
  v = await replyAgent({ agent_id: v.agent_id, answer: 'Ada bau hangus dan asap.' });
  assert.equal(v.trace[1].result.answer, 'Ada bau hangus dan asap.');
  assert.equal(v.status, 'done');
  assert.equal(v.decision, 'deny', 'not worth fixing');
  assert.equal(v.suggestion.next_aspect, 'upcycle');
  // The found fault went through the repair-worth rule, and the agent hands over to the upcycle agent.
  assert.equal(v.trace.at(-1).result.tier, 'not_worth_fixing');
  assert.match(v.trace.at(-1).result.headline, /Not worth fixing/);
  assert.equal(v.handover.to, 'upcycle');
  assert.equal(v.handover.session_id, v.session_id);
  const up = await runAspect('upcycle', { session_id: v.handover.session_id });
  assert.equal(up.aspect, 'upcycle');
  assert.equal(toolRequests.at(-1).messages.filter(m => m.role === 'tool').at(-1).content, JSON.stringify({ answer: 'Ada bau hangus dan asap.' }));
});

test('agent: the loop stops at 8 steps and hands off', async () => {
  script = Array.from({ length: 20 }, () => calls(tc('identify_appliance', { why: 'Again.' })));
  const v = await startAgent({ text: 'fan broken', max_steps: 50 });
  assert.equal(v.max_steps, 8, 'max_steps is clamped to 8');
  assert.equal(v.steps_used, 8);
  assert.equal(toolRequests.length, 8);
  assert.equal(v.status, 'handoff');
  assert.equal(v.trace.length, 9);
  assert.equal(v.trace.at(-1).forced, true);
  assert.match(v.job_card.reason, /step cap of 8/);

  script = Array.from({ length: 5 }, () => calls(tc('identify_appliance', { why: 'Again.' })));
  const four = await startAgent({ text: 'fan broken', max_steps: 4 });
  assert.equal(four.steps_used, 4);
  assert.equal(four.status, 'handoff');
});

test('agent rules: invalid calls are errors that count as steps; one tool per turn', async () => {
  script = [
    calls(tc('make_coffee', { why: 'x' })),
    calls(tc('identify_appliance', '{not json')),
    calls(tc('report_fault', { why: 'Too early.', fault_id: 'capacitor_failed', confidence: 0.9 })),
    calls(tc('identify_appliance', { why: 'Start.' }), tc('handoff', { why: 'Also this.', reason: 'x' }, 'extra_1')),
    calls(tc('report_fault', { why: 'Guess.', fault_id: 'flux_capacitor', confidence: 0.9 })),
    calls(tc('report_fault', { why: 'Bad number.', fault_id: 'capacitor_failed', confidence: 7 })),
    calls(tc('handoff', { why: 'Give up.', reason: 'Testing the rules.' })),
  ];
  const v = await startAgent({ text: 'fan' });
  assert.equal(v.status, 'handoff');
  assert.equal(v.steps_used, 7);
  const errs = v.trace.map(t => t.result?.error || null);
  assert.match(errs[0], /Unknown tool make_coffee/);
  assert.match(errs[1], /not valid JSON/);
  assert.match(errs[2], /Identify the appliance first/);
  assert.equal(errs[3], null);
  assert.match(errs[4], /Unknown fault id flux_capacitor/);
  assert.match(errs[5], /confidence must be 0..1/);
  // The second call in a turn was not run; the model was told so.
  const extra = toolRequests[4].messages.find(m => m.tool_call_id === 'extra_1');
  assert.match(JSON.parse(extra.content).error, /Only one tool call/);
  assert.equal(v.job_card.reason, 'Testing the rules.');
});

test('agent rules: under 0.6 item confidence, report_fault is blocked', async () => {
  perceived = { ...FAN, confidence: 0.4 };
  script = [
    calls(tc('identify_appliance', { why: 'Start.' })),
    calls(tc('report_fault', { why: 'Guess.', fault_id: 'capacitor_failed', confidence: 0.9 })),
    calls(tc('ask_user', { why: 'Not sure.', question: 'What is this item?' })),
  ];
  const v = await startAgent({ photo: 'AAAA' });
  assert.match(v.trace[1].result.error, /under 0.6/);
  assert.equal(v.waiting_for, 'answer');
});

test('agent rules: the second not_confirmed part check forces a hand-off', async () => {
  script = [
    calls(tc('identify_appliance', { why: 'Start.' })),
    calls(tc('check_part_photo', { why: 'Check the capacitor.', part: 'capacitor' })),
    calls(tc('check_part_photo', { why: 'Check the fuse.', part: 'thermal_fuse' })),
  ];
  verdicts = [{ verdict: 'not_confirmed', seen: 'Looks fine.' }, { verdict: 'not_confirmed', seen: 'Looks fine.' }];
  let v = await startAgent({ photo: 'AAAA', text: 'fan dead' });
  v = await replyAgent({ agent_id: v.agent_id, photo: 'BBBB' });
  assert.equal(v.waiting_for, 'part_photo');
  v = await replyAgent({ agent_id: v.agent_id, photo: 'CCCC' });
  assert.equal(v.status, 'handoff');
  assert.equal(v.trace.at(-1).forced, true);
  assert.equal(v.job_card.part_checks.length, 2);
  assert.equal(toolRequests.length, 3, 'the model was not asked again after the second failure');
});

test('agent: no tool call twice falls back to the two-call path, labelled single_call', async () => {
  script = [text('It is probably the capacitor.'), text('Yes, the capacitor.')];
  const v = await startAgent({ photo: 'AAAA', text: 'hum, no spin', unplugged: true });
  assert.equal(v.mode, 'single_call');
  assert.equal(v.status, 'done');
  assert.equal(v.trace.at(-1).tool, 'single_call');
  assert.match(v.trace.at(-1).why, /not an agent loop/);
  assert.equal(v.suggestion.suspects[0].fault_id, 'capacitor_failed');
  assert.equal(v.steps_used, 2);
});

test('agent reply: wrong replies are refused', async () => {
  script = [calls(tc('handoff', { why: 'x', reason: 'y' }))];
  const v = await startAgent({ text: 'fan' });
  await assert.rejects(replyAgent({ agent_id: v.agent_id, answer: 'hi' }), /Nothing to reply to/);
  await assert.rejects(replyAgent({ agent_id: 'nope' }), /Unknown agent_id/);
  await assert.rejects(startAgent({}), /Send photo, text/);
});
