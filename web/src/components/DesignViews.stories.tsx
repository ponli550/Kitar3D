import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';
import { DesignViews } from './DesignViews';
import type { Design } from '../types';
import run from '../fixtures/upcycle.design.json';
import revised from '../fixtures/upcycle.design.revised.json';

// Both designs are the upcycle agent's own answers, captured.
const meta = preview.meta({ component: DesignViews, args: { design: run.design as unknown as Design } });

export const PutTogether = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: /Top view/ })).toBeVisible();
    await expect(canvas.getByRole('img', { name: /Front view/ })).toBeVisible();
    await expect(canvas.getByRole('img', { name: /Side view/ })).toBeVisible();
  },
});

/** Picking a piece marks it in all three views and says where it comes from. */
export const PieceChosen = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /front guard/ }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Taken from the device.');
    await userEvent.click(canvas.getByRole('button', { name: /plastic jar/ }));
    await expect(canvas.getByRole('status')).toHaveTextContent('From your own stock.');
  },
});

export const PulledApart = meta.story({
  args: { design: revised.design as unknown as Design },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Pull apart' }));
    await expect(canvas.getByRole('button', { name: 'Pull apart' })).toHaveAttribute('aria-pressed', 'true');
  },
});
