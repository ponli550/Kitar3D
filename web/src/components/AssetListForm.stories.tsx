import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { AssetListForm, EXAMPLE_LISTS } from './AssetListForm';

// Typed-in input for the form, not backend output. The same list is used by the backend's own fleet test.
const csv = 'jenis,kuantiti\nKomputer Riba,2\nKomputer Meja,3\nTelefon Bimbit,10\nPencetak,1\nKetuhar Gelombang Mikro,1\nLaser printer,4';
const meta = preview.meta({ component: AssetListForm, args: { onSubmit: fn() } });

export const Empty = meta.story({ play: async ({ canvas }) => { await expect(canvas.getByRole('button', { name: 'Make the report' })).toBeDisabled(); } });
export const Filled = meta.story({
  args: { initialCsv: csv },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('6 rows after the header')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Make the report' }));
    await expect(args.onSubmit).toHaveBeenCalledWith({ csv, org_type: 'government' });
  },
});
export const Working = meta.story({ args: { initialCsv: csv, busy: true } });
// The message is the backend's own, for a list with no usable column.
export const Refused = meta.story({ args: { initialCsv: 'nama,bil\nKerusi,3', error: 'The CSV needs a column named one of: category, description, item, type, jenis, keterangan, perihal, aset, asset.' } });

/** An example list fills the box. The numbers can then be changed before the report is made. */
export const ExampleListChosen = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'School computer lab' }));
    await expect(canvas.getByText('3 rows after the header')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Make the report' }));
    await expect(args.onSubmit).toHaveBeenCalledWith({ csv: EXAMPLE_LISTS[1].csv, org_type: 'government' });
  },
});
