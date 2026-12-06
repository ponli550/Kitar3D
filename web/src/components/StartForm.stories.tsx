import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { StartForm, EXAMPLE_CASES } from './StartForm';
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

/** An example case fills in the description; the same request is then sent as for typed text. */
export const ExampleCaseChosen = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Fan smells burnt' }));
    await expect(canvas.getByRole('textbox')).toHaveValue(EXAMPLE_CASES[0].text);
    await userEvent.click(canvas.getByRole('button', { name: 'Check this item' }));
    await expect(args.onSubmit).toHaveBeenCalledWith({ text: EXAMPLE_CASES[0].text, photo: null, org_type: 'household' });
  },
});

/** With a way to load pictures, an example also attaches its photo, and the photo is sent with the text. */
export const ExampleAttachesPhoto = meta.story({
  args: { loadPhoto: fn(async (_src: string, name: string) => new File(['example'], name, { type: 'image/jpeg' })) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Microwave does not heat' }));
    await expect(args.loadPhoto).toHaveBeenCalledWith(EXAMPLE_CASES[2].photo.src, EXAMPLE_CASES[2].photo.file);
    await expect(await canvas.findByRole('img', { name: 'Your photo: example-microwave.jpg' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Check this item' }));
    await expect(args.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ text: EXAMPLE_CASES[2].text, photo: expect.objectContaining({ name: 'example-microwave.jpg' }) }));
  },
});

/** A picture that cannot be loaded leaves the description in place and no photo attached. */
export const ExamplePhotoFails = meta.story({
  args: { loadPhoto: fn(async () => { throw new Error('offline'); }) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Fan smells burnt' }));
    await expect(canvas.getByRole('textbox')).toHaveValue(EXAMPLE_CASES[0].text);
    await expect(canvas.queryByRole('img', { name: /Your photo/ })).toBeNull();
  },
});
