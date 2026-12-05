import preview from '../../.storybook/preview';
import { PartsTray } from './PartsTray';
import type { Part } from '../types';
import laptop from '../fixtures/laptop.overview.json';
import desktop from '../fixtures/desktop-pc.overview.json';
import microwave from '../fixtures/microwave-oven.overview.json';

const parts = (f: { parts: unknown }) => f.parts as Part[];
const meta = preview.meta({ component: PartsTray });

export const LaptopPartsToReuse = meta.story({ args: { title: 'Parts that can be taken out', parts: parts(laptop).filter(p => p.sellable) } });
export const LaptopToRecovery = meta.story({ args: { title: 'To licensed recovery', parts: parts(laptop).filter(p => !p.sellable) } });
export const MassNotInSource = meta.story({ args: { title: 'Desktop PC parts', parts: parts(desktop).filter(p => p.level !== 'material') } });
export const SealedParts = meta.story({ args: { title: 'Microwave oven: sealed parts', parts: parts(microwave).filter(p => p.do_not_open) } });
export const Empty = meta.story({ args: { title: 'Parts that can be taken out', parts: [], emptyText: 'Nothing is taken out of this device.' } });
