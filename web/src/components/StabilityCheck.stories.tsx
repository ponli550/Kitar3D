import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { StabilityCheck } from './StabilityCheck';
import type { StabilityResult } from '../types';
import fx from '../fixtures/stability.json';

const meta = preview.meta({ component: StabilityCheck });

/** A real design from the AI, computed by code: it stands, with the figures and what was left out. */
export const Stands = meta.story({
  args: { result: fx.stands as StabilityResult },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^It stands:/)).toBeVisible();
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(canvas.getByText(/No pass mark is applied/)).toBeVisible();
  },
});

/** The centre of mass is outside the base: it falls on its own. */
export const FallsOver = meta.story({
  args: { result: fx.falls as StabilityResult },
  play: async ({ canvas }) => { await expect(canvas.getByRole('alert')).toHaveTextContent(/falls over on its own/); await expect(canvas.queryByText('Tips when tilted past')).toBeNull(); },
});

/** A wide top on a narrow foot: a small weight on its edge tips it. A material with no mass is named as not counted. */
export const TopOverhangs = meta.story({
  args: { result: fx.overhang as StabilityResult },
  play: async ({ canvas }) => { await expect(canvas.getByText('0.08 kg')).toBeVisible(); await expect(canvas.getByText(/Not counted, because no mass is on file: plastic jar/)).toBeVisible(); },
});

/** A hanging design is held by its fasteners: not checked, and it says so. */
export const HangingNotChecked = meta.story({
  args: { result: fx.notChecked as StabilityResult },
  play: async ({ canvas }) => { await expect(canvas.getByText('Not computed.')).toBeVisible(); },
});

/** A design with no layout (the offline designer's, or one saved earlier). */
export const NoLayout = meta.story({
  args: { result: fx.noLayout as StabilityResult },
  play: async ({ canvas }) => { await expect(canvas.getByText(/Pieces without a size and a resting place: guard/)).toBeVisible(); },
});
