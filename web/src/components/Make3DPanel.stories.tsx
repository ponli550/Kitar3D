import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Make3DPanel } from './Make3DPanel';
import type { Hi3dQuote, Hi3dTask, Hi3dUsage } from '../types';
import work from '../../public/hi3d/work.json';
import needs from '../fixtures/hi3d.needs-approval.json';
import balance from '../fixtures/hi3d.balance.json';
import usage from '../fixtures/hi3d.usage.json';

// The price is the backend's own quote, the balance is the real balance of the team's Hi3D API account when captured,
// and the usage line is the project's ledger. The running and finished stories use the project's one real 3D job. It was paid for
// through the Hi3D connector, not this server, so its id, credits and model file are real but are put into the server's task shape by hand.
const meta = preview.meta({
  component: Make3DPanel,
  args: { hasConcept: false, quote: null, balance: null, task: null, usage: usage as Hi3dUsage, onQuote: fn(), onApprove: fn() },
});

export const Decide = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Get the price for the photo' })).toBeDisabled();
    await expect(canvas.getByLabelText('Or a photo of what you built')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'No concept picture to use' })).toBeDisabled();
  },
});
/** No photo needed: the drawing of the accepted design is the picture. */
export const UseTheDesignDrawing = meta.story({
  args: { onUseDrawing: fn() },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Use the drawing of this design' }));
    await expect(args.onUseDrawing).toHaveBeenCalled();
  },
});
/** Signed in to Hi3D: the panel says whose credits will be spent. */
export const OwnAccount = meta.story({
  args: { ownAccount: true },
  play: async ({ canvas }) => { await expect(canvas.getByText(/paid from your own credits/)).toBeVisible(); },
});
/** Not signed in: the price can still be seen, and the panel points to Settings. */
export const NoAccount = meta.story({
  args: { ownAccount: false },
  play: async ({ canvas }) => { await expect(canvas.getByRole('link', { name: 'connect your Hi3D account in Settings' })).toHaveAttribute('href', '#/settings'); },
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

const job = work.jobs[1];
const task = (over: Partial<Hi3dTask>): Hi3dTask => ({ kind: 'generate', task_id: job.task_id, state: 'processing', url: null, cover_url: null, credits_consumed: null, done: false, ...over });

export const JobRunning = meta.story({
  args: { quote: needs.quote as Hi3dQuote, balance: balance.credits, task: task({}) },
  play: async ({ canvas }) => { await expect(canvas.getByRole('status')).toHaveTextContent('Hi3D is building the model'); },
});

export const JobDone = meta.story({
  args: { quote: needs.quote as Hi3dQuote, balance: balance.credits, task: task({ state: 'success', done: true, url: work.model, credits_consumed: job.credits }) },
  play: async ({ canvas }) => { await expect(canvas.getByRole('img', { name: /3D model/ })).toBeVisible(); await expect(canvas.getByText(new RegExp(job.task_id))).toBeVisible(); },
});

/** The server's own answer for a failed job: Hi3D refunds it, so no credits are counted. */
export const JobFailed = meta.story({
  args: { quote: needs.quote as Hi3dQuote, balance: balance.credits, task: task({ state: 'failed', done: true, credits_consumed: 0, message: 'generate failed' }) },
  play: async ({ canvas }) => { await expect(canvas.getByRole('alert')).toHaveTextContent('Hi3D could not build the model: generate failed'); },
});
