import { expect, fn, userEvent } from 'storybook/test';
import preview from '../../.storybook/preview';
import { SettingsView } from './SettingsView';
import usage from '../fixtures/hi3d.usage.json';
import balance from '../fixtures/hi3d.balance.json';
import type { Hi3dUsage } from '../types';

// The balance and the usage record are the server's own, captured. The credit price starts empty: Kitar3D has no source for it.
const meta = preview.meta({
  component: SettingsView,
  args: { server: { llm: 'ilmu', hi3d: true }, balance, usage: usage as Hi3dUsage, creditPrice: '', onCreditPrice: fn(), saved: [], onRemoveSaved: fn() },
});

export const NoCreditPrice = meta.story({
  play: async ({ canvas, args }) => {
    await expect(canvas.getAllByText('enter the credit price').length).toBe(2); // one row per product in the usage record
    await expect(canvas.getAllByText('hanging-planter').length).toBeGreaterThan(0);
    await userEvent.type(canvas.getByLabelText(/one Hi3D credit/), '1');
    await expect(args.onCreditPrice).toHaveBeenCalled();
    for (const b of canvas.getAllByRole('button', { name: 'Not built' })) await expect(b).toBeDisabled();
  },
});

/** The price here is typed in for the story, the way a maker would type their own. */
export const CreditPriceEntered = meta.story({
  args: { creditPrice: '0.10' },
  play: async ({ canvas }) => { await expect(canvas.getByText('at least RM 4.90')).toBeVisible(); await expect(canvas.getByText('at least RM 9.80')).toBeVisible(); await expect(canvas.getByText('RM 14.70')).toBeVisible(); },
});

export const StandInAiAndNoHi3D = meta.story({ args: { server: { llm: 'mock', hi3d: false }, balance: null } });
export const ServerDown = meta.story({ args: { server: 'down', balance: null, usage: null } });
export const AskingTheServer = meta.story({ args: { server: null, balance: null, usage: null } });
