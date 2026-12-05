import preview from '../../.storybook/preview';
import { OptionCard } from './OptionCard';
import type { Option } from '../types';
import laptop from '../fixtures/laptop.overview.json';
import desktop from '../fixtures/desktop-pc.overview.json';
import microwave from '../fixtures/microwave-oven.overview.json';

const opt = (f: { options: unknown }, i: number) => (f.options as Option[])[i];
const meta = preview.meta({ component: OptionCard });

export const SellTheParts = meta.story({ args: { option: opt(laptop, 0), note: laptop.comparison_note } });
export const Upcycle = meta.story({ args: { option: opt(laptop, 1), note: laptop.comparison_note } });
export const UpperBounds = meta.story({ args: { option: opt(desktop, 1) } });
export const NothingAllowed = meta.story({ args: { option: opt(microwave, 1) } });
