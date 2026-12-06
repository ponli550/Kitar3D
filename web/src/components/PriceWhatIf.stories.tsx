import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { PriceWhatIf } from './PriceWhatIf';
import type { Worth, WorthWhatIf } from '../types';
import notWorth from '../fixtures/agent.not-worth.start.json';
import changes from '../fixtures/whatif.verdict-changes.json';
import holds from '../fixtures/whatif.verdict-holds.json';

// The verdict and both what-if answers are the backend's own, captured. The typed prices in them are made up for the story.
const meta = preview.meta({ component: PriceWhatIf, args: { worth: notWorth.worth as Worth, onTry: fn() } });

/** Nothing is sent until a number differs from the sourced price. */
export const SourcedPrices = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Work it out again' })).toBeDisabled();
    await expect(canvas.getByLabelText(/Price of a new one/)).toHaveValue(129);
  },
});

export const ReadyMadeChange = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Part at half the price' }));
    await expect(canvas.getByLabelText(/Cost of the part/)).toHaveValue(150);
    await userEvent.click(canvas.getByRole('button', { name: 'Work it out again' }));
    await expect(args.onTry).toHaveBeenCalledWith({ part_cost_rm: 150 });
  },
});

/** A RM30 part and RM20 of labour: the only way the page ever shows "Take it to a shop", since no shop labour price is sourced. */
export const VerdictWouldChange = meta.story({
  args: { result: changes as unknown as WorthWhatIf },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/your numbers, not sourced prices/)).toBeVisible();
    await expect(canvas.getByText('Take it to a shop')).toBeVisible();
    await expect(canvas.getByText(/would change from "Not worth fixing" to "Take it to a shop"/)).toBeVisible();
  },
});

export const VerdictWouldHold = meta.story({
  args: { result: holds as unknown as WorthWhatIf },
  play: async ({ canvas }) => { await expect(canvas.getByText(/would still be "Not worth fixing"/)).toBeVisible(); },
});

export const Working = meta.story({ args: { busy: true } });
