import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { WrittenOffView } from './WrittenOffView';
import type { AspectResult } from '../types';
import govAsk from '../fixtures/laptop.sell-parts.government.ask.json';
import company from '../fixtures/laptop.sell-parts.company.json';
import upcycle from '../fixtures/laptop.upcycle.json';
import recycle from '../fixtures/laptop.recycle.json';
import whatIf from '../fixtures/laptop.what-if.json';
import microwave from '../fixtures/microwave.sell-parts.json';

// Each story is one captured /api/aspect response.
const r = (x: unknown) => x as AspectResult;
const meta = preview.meta({
  component: WrittenOffView,
  parameters: { layout: 'fullscreen' },
  args: { category: company.model.category, aspect: 'sell_parts', result: null, onAspect: fn(), onConfirm: fn(), onReset: fn() },
});

export const WorkingItOut = meta.story({ args: { busy: true } });
export const GovernmentWipeFirst = meta.story({
  args: { result: r(govAsk) },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByRole('region', { name: 'Links' })).toBeNull();
    await userEvent.click(canvas.getByRole('checkbox'));
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }));
    await expect(args.onConfirm).toHaveBeenCalledWith('data_wiped');
  },
});
export const CompanySellParts = meta.story({
  args: { result: r(company) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Upcycle' }));
    await expect(args.onAspect).toHaveBeenCalledWith('upcycle');
  },
});
export const Upcycle = meta.story({ args: { aspect: 'upcycle', result: r(upcycle) } });
export const LicensedRecovery = meta.story({ args: { aspect: 'recycle', result: r(recycle) } });
export const WhatIfBurned = meta.story({ args: { aspect: 'end_of_life', result: r(whatIf) } });
export const HighVoltageNeverOpened = meta.story({ args: { category: microwave.model.category, result: r(microwave) } });
export const ServerError = meta.story({ args: { error: 'The server did not answer. Check that the backend is running, then try again.' } });
