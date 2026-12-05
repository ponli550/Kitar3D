import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { FleetReport, type FleetData } from './FleetReport';
import fleet from '../fixtures/fleet.government.json';

const report = fleet as unknown as FleetData;
const meta = preview.meta({ component: FleetReport });

// The asset list behind this report is an example; the figures are the backend's.
export const Government = meta.story({
  args: { report },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Simulation/)).toBeVisible();
    await expect(canvas.getByText(/Not matched/)).toBeVisible();
  },
});
export const NothingMatched = meta.story({
  args: { report: { ...report, totals: { ...report.totals, devices: 0 }, by_device: [] } },
});
