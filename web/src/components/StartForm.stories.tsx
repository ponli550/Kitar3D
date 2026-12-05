import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { StartForm } from './StartForm';
import handoff from '../fixtures/agent.unclear.handoff.json';

const meta = preview.meta({ component: StartForm, args: { onSubmit: fn() } });

export const Empty = meta.story({
  play: async ({ canvas }) => { await expect(canvas.getByRole('button', { name: 'Check this item' })).toBeDisabled(); },
});
export const SendsTextAndOwner = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox'), handoff.job_card.symptom);
    await userEvent.click(canvas.getByRole('radio', { name: /School/ }));
    await userEvent.click(canvas.getByRole('button', { name: 'Check this item' }));
    await expect(args.onSubmit).toHaveBeenCalledWith({ text: handoff.job_card.symptom, photo: null, org_type: 'school' });
  },
});
export const Busy = meta.story({ args: { busy: true, initialText: handoff.job_card.symptom } });
export const ServerError = meta.story({ args: { initialText: handoff.job_card.symptom, error: 'The server did not answer. Check that the backend is running, then try again.' } });
