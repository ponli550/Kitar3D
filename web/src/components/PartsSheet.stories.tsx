import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { PartsSheet } from './PartsSheet';
import type { ModelPart } from '../types';
import fan from '../fixtures/agent.diy.done.json';
import desktop from '../fixtures/desktop-pc.overview.json';

const meta = preview.meta({ component: PartsSheet });
const fanParts = fan.model.links as ModelPart[];

// The capacitor is marked suspect by the diagnosis in the captured run.
export const FanWithSuspectPart = meta.story({
  args: { title: 'Standing fan · parts', parts: fanParts },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(fanParts.length);
    await expect(canvas.getByText('suspect')).toBeVisible();
  },
});
export const StepPointsAtAPart = meta.story({ args: { title: 'Standing fan · parts', parts: fanParts, activePart: 'motor_housing' } });
// Most desktop PC parts have no mass in the source: they are drawn hatched in a strip, not sized.
export const PartsWithoutMass = meta.story({ args: { title: 'Desktop PC · parts', parts: desktop.parts as ModelPart[] } });
export const NoParts = meta.story({ args: { title: 'Parts', parts: [] } });
