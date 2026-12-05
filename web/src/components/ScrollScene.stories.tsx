import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { ScrollScene } from './ScrollScene';
import type { ModelPart } from '../types';
import fan from '../fixtures/agent.diy.done.json';
import desktop from '../fixtures/desktop-pc.overview.json';

// The blocks are the captured parts list of the standing fan: one block per part, volume in proportion to mass.
const parts = fan.model.links as ModelPart[];
const meta = preview.meta({ component: ScrollScene, parameters: { layout: 'fullscreen' }, args: { parts, shape: 'whole' } });

export const Whole = meta.story({ play: async ({ canvasElement }) => { await expect(canvasElement.querySelector('canvas')).toBeInTheDocument(); } });
export const PulledApart = meta.story({ args: { shape: 'apart' } });
export const LinedUpByMass = meta.story({ args: { shape: 'lineup' } });
export const SortedByRoute = meta.story({ args: { shape: 'sorted' } });
export const ManyDevices = meta.story({ args: { shape: 'fleet' } });
// Parts with no mass in the source are open frames of one fixed size.
export const PartsWithoutMass = meta.story({ args: { parts: desktop.parts as ModelPart[], shape: 'apart' } });
