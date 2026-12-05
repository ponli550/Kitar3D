import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { QuestionCard } from './QuestionCard';
import run from '../fixtures/agent.unclear.question.json';

const meta = preview.meta({ component: QuestionCard, args: { onAnswer: fn(), question: run.question, step: run.steps_used, maxSteps: run.max_steps } });

export const Asked = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('button', { name: 'Answer' })).toBeDisabled();
    await userEvent.type(canvas.getByRole('textbox'), 'ada bunyi dengung');
    await userEvent.click(canvas.getByRole('button', { name: 'Answer' }));
    await expect(args.onAnswer).toHaveBeenCalledWith('ada bunyi dengung');
  },
});
export const DoNotKnow = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'I do not know' }));
    await expect(args.onAnswer).toHaveBeenCalledWith('tak tahu');
  },
});
export const Sending = meta.story({ args: { busy: true } });
