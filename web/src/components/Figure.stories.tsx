import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Figure } from './Figure';
import type { Figure as F, Option } from '../types';
import laptop from '../fixtures/laptop.overview.json';
import desktop from '../fixtures/desktop-pc.overview.json';

const pick = (o: unknown, option: number, id: string) =>
  ((o as { options: Option[] }).options[option].numbers.find(n => n.id === id)) as F;

const meta = preview.meta({ component: Figure });

export const Value = meta.story({ args: { figure: pick(laptop, 0, 'kept_in_use_kg') } });
export const Range = meta.story({ args: { figure: pick(laptop, 0, 'recovery_co2e_avoided_max') } });
export const NotMeasured = meta.story({
  args: { figure: pick(laptop, 0, 'resale_rm_min') },
  play: async ({ canvas }) => { await expect(canvas.getByText('Not measured yet')).toBeVisible(); },
});
export const UpperBound = meta.story({
  args: { figure: pick(desktop, 1, 'recovery_co2e_avoided_max') },
  play: async ({ canvas }) => { await expect(canvas.getByText('upper bound')).toBeVisible(); },
});
