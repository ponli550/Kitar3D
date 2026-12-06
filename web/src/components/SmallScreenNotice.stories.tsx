import preview from '../../.storybook/preview';
import { expect, userEvent } from 'storybook/test';
import { SmallScreenNotice } from './SmallScreenNotice';

const meta = preview.meta({ component: SmallScreenNotice, parameters: { layout: 'fullscreen' } });

export const NarrowScreen = meta.story({
  args: { narrow: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('dialog', { name: 'Please open Kitar3D on a laptop' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Continue on this screen anyway' }));
    await expect(canvas.queryByRole('dialog')).toBeNull();
  },
});

/** On a laptop nothing is shown. */
export const WideScreen = meta.story({
  args: { narrow: false },
  play: async ({ canvas }) => { await expect(canvas.queryByRole('dialog')).toBeNull(); },
});
