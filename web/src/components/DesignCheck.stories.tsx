import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { DesignCheck } from './DesignCheck';
import pass from '../fixtures/design-check.pass.json';
import electrical from '../fixtures/design-check.electrical-part.json';
import notOwned from '../fixtures/design-check.not-owned.json';

const meta = preview.meta({ component: DesignCheck });

export const Passed = meta.story({ args: { check: pass }, play: async ({ canvas }) => { await expect(canvas.queryByRole('alert')).toBeNull(); } });
// The design from the passing story, with the fan motor added as a piece.
export const ElectricalPartRefused = meta.story({
  args: { check: electrical },
  play: async ({ canvas }) => { await expect(canvas.getByRole('alert')).toHaveTextContent(electrical.reasons[0].reason); },
});
// The same design checked against an empty inventory.
export const ItemsNotOwned = meta.story({ args: { check: notOwned } });
