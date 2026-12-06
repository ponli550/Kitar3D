import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { DesignModel3D } from './DesignModel3D';
import type { Design } from '../types';
import first from '../fixtures/upcycle.design.json';
import revised from '../fixtures/upcycle.design.revised.json';

const meta = preview.meta({ component: DesignModel3D });

export const HangingPlanter = meta.story({
  args: { design: first.design as Design },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('img')).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(first.design.pieces.length);
    await userEvent.click(canvas.getByRole('button', { name: 'Step 2' }));
    await expect(canvas.getByText(first.design.steps[1].text)).toBeVisible();
  },
});
// Step 4 of the captured design joins the pot to the guard: both are marked.
export const StepMarksItsPieces = meta.story({ args: { design: first.design as Design, initialStep: 4 } });
export const AfterAChange = meta.story({ args: { design: revised.design as Design } });

/** Pulled apart, the pieces joined to the largest piece float above it. */
export const PulledApart = meta.story({
  args: { design: revised.design as Design },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Pull apart' }));
    await expect(canvas.getByRole('button', { name: 'Pull apart' })).toHaveAttribute('aria-pressed', 'true');
  },
});
