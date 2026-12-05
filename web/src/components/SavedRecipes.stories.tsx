import preview from '../../.storybook/preview';
import { expect, fn, userEvent } from 'storybook/test';
import { SavedRecipes, type SavedRecipe } from './SavedRecipes';
import run from '../fixtures/upcycle.design.json';
import type { Design } from '../types';

// What saving stores for the captured design. Only the date is set here; it is the day the design was captured.
const d = run.design as unknown as Design;
const recipe: SavedRecipe = { id: d.id, title: d.title, what_it_is: d.what_it_is, pieces: d.pieces.length, steps: d.steps.length, tools: d.tools, saved_at: '2026-12-06T00:00:00.000Z' };

const meta = preview.meta({ component: SavedRecipes, args: { recipes: [recipe], onRemove: fn() } });

export const OneSaved = meta.story({
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText(d.title)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: `Remove ${d.title}` }));
    await expect(args.onRemove).toHaveBeenCalledWith(d.id);
  },
});

export const NothingSaved = meta.story({ args: { recipes: [] } });
