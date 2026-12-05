import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { OrgTypeSelect } from './OrgTypeSelect';

const meta = preview.meta({ component: OrgTypeSelect, args: { onChange: fn(), value: 'household' } });

export const Household = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('radio', { name: /Government/ }));
    await expect(args.onChange).toHaveBeenCalledWith('government');
  },
});
export const Government = meta.story({ args: { value: 'government' } });
export const Disabled = meta.story({ args: { disabled: true } });
