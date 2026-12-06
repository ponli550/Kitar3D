import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { UnknownItem } from './UnknownItem';
import type { Analysis } from '../types';
import kettle from '../fixtures/analyze.unknown.json';

// The server's own answer for "Cerek elektrik saya tidak panas lagi", captured with the real AI.
const analysis = kettle as unknown as Analysis;
const meta = preview.meta({ component: UnknownItem, args: { analysis, onReset: fn() } });

/** A device with no parts file still ends in something the owner can do. */
export const ElectricKettle = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'electric kettle' })).toBeVisible();
    await expect(canvas.getByText(/Do not open it/)).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'E-waste collection centres near you' })).toHaveAttribute('href', expect.stringContaining('google.com/maps'));
    await userEvent.click(canvas.getByRole('button', { name: 'Start over' }));
    await expect(args.onReset).toHaveBeenCalled();
  },
});

/** When the AI cannot name the item at all, the card says so instead of showing a name. */
export const NotRecognised = meta.story({
  args: { analysis: { ...analysis, item: { ...analysis.item, category: 'unknown', notes: undefined } } },
  play: async ({ canvas }) => { await expect(canvas.getByRole('heading', { name: 'Item not recognised' })).toBeVisible(); },
});
