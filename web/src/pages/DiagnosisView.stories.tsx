import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { DiagnosisView } from './DiagnosisView';
import type { AgentRun, WorthWhatIf } from '../types';
import waiting from '../fixtures/agent.diy.waiting-unplug.json';
import done from '../fixtures/agent.diy.done.json';
import notWorth from '../fixtures/agent.not-worth.start.json';
import cannot from '../fixtures/agent.cannot-decide.start.json';
import question from '../fixtures/agent.unclear.question.json';
import handoff from '../fixtures/agent.unclear.handoff.json';
import whatIf from '../fixtures/whatif.verdict-changes.json';

// Each story is one captured response of the diagnosis agent. No story for the "photo of a part" pause
// or the "take it to a shop" verdict: the stand-in AI never produced either.
const run = (x: unknown) => x as AgentRun;
const meta = preview.meta({
  component: DiagnosisView,
  parameters: { layout: 'fullscreen' },
  args: { run: null, onStart: fn(), onUnplug: fn(), onAnswer: fn(), onPartPhoto: fn(), onUpcycle: fn(), onReset: fn() },
});

export const Start = meta.story({});
export const Checking = meta.story({ args: { busy: true } });
export const ServerNotReachable = meta.story({ args: { error: 'The server did not answer. Check that the backend is running, then try again.' } });
export const AgentAsksAQuestion = meta.story({ args: { run: run(question) } });
export const UnplugBeforeSteps = meta.story({
  args: { run: run(waiting) },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('No step is shown yet.')).toBeVisible();
    await userEvent.click(canvas.getByRole('checkbox'));
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }));
    await expect(args.onUnplug).toHaveBeenCalled();
  },
});
export const FixItYourself = meta.story({
  args: { run: run(done) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: new RegExp(done.suggestion.steps[0].text.slice(0, 20)) }));
    await expect(canvas.getByRole('listitem', { current: true })).toHaveTextContent('motor housing');
  },
});
export const NotWorthFixing = meta.story({
  args: { run: run(notWorth) },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByRole('region', { name: 'Repair steps' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Upcycle the safe parts' }));
    await expect(args.onUpcycle).toHaveBeenCalledWith(notWorth.handover);
  },
});
export const CannotDecide = meta.story({ args: { run: run(cannot) } });
export const HandedToAShop = meta.story({ args: { run: run(handoff) } });

/** Under the verdict the prices can be changed. The answer is marked as a what-if and the verdict above stays. */
export const PricesChanged = meta.story({
  args: { run: run(notWorth), onWhatIf: fn(), whatIf: whatIf as unknown as WorthWhatIf },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getAllByText('Not worth fixing').length).toBeGreaterThan(0);
    await expect(canvas.getByText('Take it to a shop')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'New one costs double' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Work it out again' }));
    await expect(args.onWhatIf).toHaveBeenCalledWith({ new_price_rm: 258 });
  },
});
