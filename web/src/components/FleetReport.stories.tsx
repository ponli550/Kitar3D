import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { FleetReport, type FleetData } from './FleetReport';
import fleet from '../fixtures/fleet.government.json';
import unread from '../fixtures/fleet.unread-quantity.json';
import noneCounted from '../fixtures/fleet.none-counted.json';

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
/** Three rows whose quantity cannot be read: each is listed as it was written, and "1,200" in quotes counts as 1,200. */
export const QuantityNotRead = meta.story({
  args: { report: unread as unknown as FleetData },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: /^1,200 devices/ })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: /Quantity not read/ })).toBeVisible();
    await expect(canvas.getByText(/Telefon Bimbit, quantity given as "-5"/)).toBeVisible();
  },
});
/** Every row has a quantity that cannot be read, so there are no totals to show. */
export const NothingCounted = meta.story({
  args: { report: noneCounted as unknown as FleetData },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('No row in the list could be counted.')).toBeVisible();
    await expect(canvas.getByText(/Pencetak, quantity given as "abc"/)).toBeVisible();
  },
});
export const NothingMatched = meta.story({
  args: { report: { ...report, totals: { ...report.totals, devices: 0 }, by_device: [] } },
});
