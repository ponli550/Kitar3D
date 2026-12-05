import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { SymptomField } from './SymptomField';
import handoff from '../fixtures/agent.unclear.handoff.json';

const meta = preview.meta({ component: SymptomField, args: { onChange: fn(), value: '' } });

export const Empty = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox'), 'k');
    await expect(args.onChange).toHaveBeenCalledWith('k');
  },
});
// The sentence is the one the captured run was started with.
export const Filled = meta.story({ args: { value: handoff.job_card.symptom } });
export const Disabled = meta.story({ args: { value: handoff.job_card.symptom, disabled: true } });
