import { fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { FleetView } from './FleetView';
import type { FleetData } from '../components/FleetReport';
import fleet from '../fixtures/fleet.government.json';

const meta = preview.meta({ component: FleetView, parameters: { layout: 'fullscreen' }, args: { report: null, onSubmit: fn(), onReset: fn() } });

export const Start = meta.story({});
export const Report = meta.story({ args: { report: fleet as unknown as FleetData } });
