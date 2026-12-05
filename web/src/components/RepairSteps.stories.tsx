import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { RepairSteps } from './RepairSteps';
import done from '../fixtures/agent.diy.done.json';
import waiting from '../fixtures/agent.diy.waiting-unplug.json';

const meta = preview.meta({ component: RepairSteps, args: { onStep: fn() } });

export const Approved = meta.story({
  args: { summary: done.suggestion.summary, steps: done.suggestion.steps, links: done.suggestion.links },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: new RegExp(done.suggestion.steps[1].text.slice(0, 20)) }));
    await expect(args.onStep).toHaveBeenCalledWith(2);
  },
});
export const StepSelected = meta.story({ args: { steps: done.suggestion.steps, activeStep: 2 } });
// Before the plug is confirmed out, the backend returns no steps at all.
export const HeldBackUntilUnplugged = meta.story({
  args: { summary: waiting.suggestion.summary, steps: waiting.suggestion.steps },
  play: async ({ canvas }) => { await expect(canvas.getByText('No step is shown yet.')).toBeVisible(); },
});
