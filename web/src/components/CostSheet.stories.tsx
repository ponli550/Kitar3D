import preview from '../../.storybook/preview';
import { expect, userEvent } from 'storybook/test';
import { CostSheet } from './CostSheet';
import work from '../../public/hi3d/work.json';

// The jobs are the two real Hi3D jobs behind the demo object.
const meta = preview.meta({ component: CostSheet, args: { product: work.title, jobs: work.jobs, notRecorded: ['ILMU AI calls (not recorded yet)'] } });

/** Before the maker has typed anything: credits only, no ringgit figure is made up. */
export const CreditsOnly = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText('at least RM 0.00')).toBeVisible();
    await expect(canvas.getByText(/49 Hi3D credits \(no price per credit entered\)/)).toBeVisible();
    await expect(canvas.getByText(/ILMU AI calls/)).toBeVisible();
  },
});

export const PriceAndMaterialsEntered = meta.story({
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText(/one Hi3D credit/), '0.10');
    await userEvent.click(canvas.getByRole('button', { name: 'Add an item' }));
    await userEvent.type(canvas.getByLabelText('Item 1'), 'string');
    await userEvent.type(canvas.getByLabelText('Price (RM)'), '3.50');
    await expect(canvas.getByText('at least RM 8.40')).toBeVisible();
    await expect(canvas.queryByText(/no price per credit entered/)).toBeNull();
  },
});

export const MaterialWithoutPrice = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add an item' }));
    await expect(canvas.getByText('1 material with no price')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Remove item 1' }));
    await expect(canvas.queryByText('1 material with no price')).toBeNull();
  },
});

/** Every cost is known: the figure is stated without "at least". */
export const EverythingCounted = meta.story({
  args: { notRecorded: [] },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText(/one Hi3D credit/), '0.10');
    await expect(canvas.getByText('RM 4.90')).toBeVisible();
    await expect(canvas.getByText('Cost to cover')).toBeVisible();
  },
});

export const NoPaidJobs = meta.story({ args: { jobs: [] } });

/** On the settings page the credit price is typed once, above the sheets, so the sheet has no field for it. */
export const PriceSetOnPage = meta.story({
  args: { priceSetOnPage: true, creditPrice: '0.10' },
  play: async ({ canvas }) => { await expect(canvas.queryByLabelText(/one Hi3D credit/)).toBeNull(); },
});
