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

/** Before sign-in: one link to Hi3D, and a plain statement that Kitar3D never sees the password. */
export const OwnAccountNotConnected = meta.story({
  args: { own: { connected: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Connect your Hi3D account' })).toHaveAttribute('href', '/api/hi3d/connect');
    await expect(canvas.getByText(/never sees your password/)).toBeVisible();
  },
});

/** After sign-in: the user's own balance, and a way out. The figure is an example. */
export const OwnAccountConnected = meta.story({
  args: { own: { connected: true, credits: 120 }, onDisconnect: fn() },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText(/Your balance: 120 credits/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Disconnect' }));
    await expect(args.onDisconnect).toHaveBeenCalled();
  },
});

const aiUsage = { mode: 'ilmu', note: '', recorded: { since: '2026-12-06T02:07:12.492Z', calls: 53, failed: 0, prompt_tokens: 30000, completion_tokens: 4000, calls_without_token_count: 0, by_model: { 'ilmu-v3.1': 53 } } };

/** No token price typed: the calls and tokens are shown, and no ringgit figure is made up. */
export const AiCallsWithoutPrice = meta.story({
  args: { ai: aiUsage, tokenPrice: { input: '', output: '' }, onTokenPrice: fn() },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText('enter both token prices')).toBeVisible();
    await userEvent.type(canvas.getByLabelText('Tokens in (RM per million)'), '2');
    await expect(args.onTokenPrice).toHaveBeenCalled();
  },
});

/** Both prices typed (example prices, not ILMU's): 30,000 in at RM 10 and 4,000 out at RM 50 per million is RM 0.50. */
export const AiCallsPriced = meta.story({
  args: { ai: aiUsage, tokenPrice: { input: '10', output: '50' }, onTokenPrice: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('cell', { name: 'RM 0.50' })).toBeVisible();
    await expect(canvas.getAllByText(/RM 0\.50 at your token prices/).length).toBeGreaterThan(0);
  },
});

/** Signed in, with two things read from the user's Hi3D account. The ids are examples. */
export const OwnCreations = meta.story({
  args: { own: { connected: true, credits: 120 }, onDisconnect: fn(), onViewCreation: fn(),
    creations: [
      { task_id: 'aaaaaaaa11112222', kind: '3D model', status: 'succeeded', created_at: '2026-12-06T02:53:06.392Z', model_page: 'https://www.hi3d.ai/3d-model/aaaaaaaa11112222', can_view: true },
      { task_id: 'bbbbbbbb33334444', kind: 'Picture', status: 'succeeded', created_at: '2026-12-06T02:18:53.901Z', model_page: null, can_view: false },
    ] },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'View here: 3D model aaaaaaaa' }));
    await expect(args.onViewCreation).toHaveBeenCalledWith('aaaaaaaa11112222');
    await expect(canvas.getByRole('link', { name: 'On Hi3D: 3D model aaaaaaaa' })).toHaveAttribute('href', expect.stringContaining('hi3d.ai/3d-model'));
  },
});

/** "View here" on an older model: Hi3D's link to the file has expired, so the page says so and points at Hi3D instead of showing an empty viewer. */
export const OwnCreationLinkExpired = meta.story({
  args: { ...OwnCreations.input.args, viewing: { kind: 'generate', task_id: 'aaaaaaaa11112222', state: 'success', url: null, cover_url: null, credits_consumed: null, done: true, expired: true,
    message: 'Hi3D no longer serves the file for this job: its download link has expired, and Hi3D gives out no new one. The model itself is still in your Hi3D account.', model_page: 'https://www.hi3d.ai/3d-model/aaaaaaaa11112222' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(/download link has expired/);
    await expect(canvas.getByRole('link', { name: 'Open it on Hi3D' })).toHaveAttribute('href', 'https://www.hi3d.ai/3d-model/aaaaaaaa11112222');
  },
});
