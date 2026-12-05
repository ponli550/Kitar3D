import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { RecoveryList } from './RecoveryList';
import run from '../fixtures/upcycle.questions.json';

const meta = preview.meta({ component: RecoveryList });

export const FanElectricalParts = meta.story({
  args: { items: run.recovery },
  play: async ({ canvas }) => { await expect(canvas.getAllByRole('link').length).toBeGreaterThan(0); },
});
export const NoElectricalParts = meta.story({ args: { items: [] } });
