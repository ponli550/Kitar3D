import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { WhatIfPanel } from './WhatIfPanel';
import type { Figure, Hazard, Note } from '../types';
import laptop from '../fixtures/laptop.what-if.json';
import microwave from '../fixtures/microwave-oven.overview.json';
import phone from '../fixtures/smartphone.overview.json';

const meta = preview.meta({ component: WhatIfPanel });
const fromOverview = (f: { what_if: { burn: unknown; hazards: unknown } }) => ({ numbers: f.what_if.burn as Figure[], hazards: f.what_if.hazards as Hazard[] });

export const Laptop = meta.story({
  args: { numbers: laptop.suggestion.numbers as Figure[], hazards: laptop.suggestion.hazards as Hazard[], notes: laptop.suggestion.notes as Note[] },
  play: async ({ canvas }) => { await expect(canvas.getByText(/Simulation/)).toBeVisible(); },
});
export const NoDioxinFigure = meta.story({ args: fromOverview(microwave) });
export const Smartphone = meta.story({ args: fromOverview(phone) });
