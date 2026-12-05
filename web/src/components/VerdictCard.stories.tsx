import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { VerdictCard } from './VerdictCard';
import type { Worth } from '../types';
import diy from '../fixtures/agent.diy.done.json';
import notWorth from '../fixtures/agent.not-worth.start.json';
import cannot from '../fixtures/agent.cannot-decide.start.json';

// No story for "Take it to a shop": the backend has no shop labour cost yet, so it never returns that tier.
const meta = preview.meta({ component: VerdictCard, args: { onUpcycle: fn() } });

export const FixItYourself = meta.story({
  args: { worth: diy.worth as Worth },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(diy.worth.headline)).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
});
export const NotWorthFixing = meta.story({
  args: { worth: notWorth.worth as Worth, handover: notWorth.handover },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Upcycle the safe parts' }));
    await expect(args.onUpcycle).toHaveBeenCalledWith(notWorth.handover);
  },
});
export const CannotDecide = meta.story({
  args: { worth: cannot.worth as Worth },
  play: async ({ canvas }) => { await expect(canvas.getByText('Missing')).toBeVisible(); },
});
