import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Make3DPanel } from './Make3DPanel';
import type { Hi3dQuote, Hi3dUsage } from '../types';
import needs from '../fixtures/hi3d.needs-approval.json';
import balance from '../fixtures/hi3d.balance.json';
import usage from '../fixtures/hi3d.usage.json';

// The price is the backend's own quote, the balance is the real balance of the team's Hi3D API account when captured,
// and the usage line is the project's ledger. No story shows a running or finished job: none has been paid for yet.
const meta = preview.meta({
  component: Make3DPanel,
  args: { hasConcept: false, quote: null, balance: null, task: null, usage: usage as Hi3dUsage, onQuote: fn(), onApprove: fn() },
});

export const Decide = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Get the price' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'No concept picture to use' })).toBeDisabled();
  },
});
export const WithConceptPicture = meta.story({
  args: { hasConcept: true },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Use the concept picture' }));
    await expect(args.onQuote).toHaveBeenCalledWith('concept');
  },
});
export const PriceShownNotEnoughCredits = meta.story({
  args: { quote: needs.quote as Hi3dQuote, balance: balance.credits },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(`${needs.quote.credits} needed`);
    await expect(canvas.getByRole('button', { name: /Spend/ })).toBeDisabled();
  },
});
export const BalanceNotReadable = meta.story({ args: { quote: needs.quote as Hi3dQuote, balance: null, error: 'Hi3D is not configured. Set HI3D_ACCESS_KEY and HI3D_SECRET_KEY.' } });
