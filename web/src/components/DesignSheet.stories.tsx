import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { DesignSheet } from './DesignSheet';
import type { Design } from '../types';
import first from '../fixtures/upcycle.design.json';
import revised from '../fixtures/upcycle.design.revised.json';

const meta = preview.meta({ component: DesignSheet });

export const FirstDesign = meta.story({
  args: { design: first.design as Design },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: first.design.title })).toBeVisible();
    await expect(canvas.getAllByRole('row')).toHaveLength(first.design.pieces.length + 1);
  },
});
export const AfterAChange = meta.story({ args: { design: revised.design as Design } });
