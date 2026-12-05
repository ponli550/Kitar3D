import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { SafetyGate } from './SafetyGate';
import ask from '../fixtures/fan.repair.ask-unplug.json';
import microwave from '../fixtures/microwave.sell-parts.json';

const meta = preview.meta({ component: SafetyGate, args: { onConfirm: fn() } });

export const Unplug = meta.story({
  args: { kind: 'unplugged', detail: ask.suggestion.questions[0] },
  play: async ({ canvas, userEvent, args }) => {
    const go = canvas.getByRole('button', { name: 'Continue' });
    await expect(go).toBeDisabled();
    await userEvent.click(canvas.getByRole('checkbox'));
    await userEvent.click(go);
    await expect(args.onConfirm).toHaveBeenCalledWith('unplugged');
  },
});
export const UnplugConfirmed = meta.story({ args: { kind: 'unplugged', confirmed: true } });
export const WipeTheDrive = meta.story({ args: { kind: 'data_wiped' } });
export const DoNotOpen = meta.story({
  args: { kind: 'do_not_open' },
  play: async ({ canvas }) => { await expect(canvas.queryByRole('button')).toBeNull(); },
});
export const HighVoltage = meta.story({ args: { kind: 'high_voltage', detail: microwave.suggestion.summary } });
