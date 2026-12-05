import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { PreferenceForm } from './PreferenceForm';
import run from '../fixtures/upcycle.questions.json';

const meta = preview.meta({ component: PreferenceForm, args: { onAnswer: fn(), questions: run.questions } });

export const Asked = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const boxes = canvas.getAllByRole('textbox');
    await expect(canvas.getByRole('button', { name: 'Design it' })).toBeDisabled();
    await userEvent.type(boxes[0], 'Gantung di balkoni');
    await userEvent.type(boxes[1], 'pokok kecil');
    await userEvent.click(canvas.getByRole('button', { name: 'Design it' }));
    await expect(args.onAnswer).toHaveBeenCalledWith(['Gantung di balkoni', 'pokok kecil']);
  },
});
export const Designing = meta.story({ args: { busy: true } });
