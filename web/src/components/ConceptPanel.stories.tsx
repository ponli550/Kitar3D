import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { ConceptPanel } from './ConceptPanel';
import type { Concept } from '../types';
import start from '../fixtures/concept.start.json';
import revised from '../fixtures/concept.revised.json';
import notUnderstood from '../fixtures/concept.change-not-understood.json';
import picture from '../../public/hi3d/planter-concept.png?inline';

// The backend had no image service when the fixtures were captured, so its responses are all the "no picture" state.
// One story adds a real picture: made with Hi3D image generation from the prompt of this same design
// (job c3a0d6e4…, 4 credits, in backend/data/hi3d-usage.jsonl). It did not pass through the backend's own check.
const meta = preview.meta({ component: ConceptPanel, args: { onRevise: fn(), onApprove: fn() } });

export const NoImageService = meta.story({
  args: { concept: start as Concept },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText(start.image.message)).toBeVisible();
    await userEvent.type(canvas.getByRole('textbox'), 'longer strings');
    await userEvent.click(canvas.getByRole('button', { name: 'Change it' }));
    await expect(args.onRevise).toHaveBeenCalledWith('longer strings');
  },
});
export const PictureMadeWithHi3D = meta.story({
  args: { concept: { ...(start as Concept), image: { state: 'ready', mime: 'image/png', base64: picture.split(',')[1], prompt: start.image.prompt, caption: start.design.caption } } },
  play: async ({ canvas }) => { await expect(canvas.getByRole('img', { name: /AI concept picture/ })).toBeVisible(); },
});
export const AfterAChange = meta.story({ args: { concept: revised as Concept } });
export const ChangeNotUnderstood = meta.story({
  args: { concept: notUnderstood as Concept },
  play: async ({ canvas }) => { await expect(canvas.getByRole('alert')).toHaveTextContent(notUnderstood.revision.message); },
});
export const NoChangesLeft = meta.story({ args: { concept: { ...(revised as Concept), revisions_left: 0 } } });
export const Redrawing = meta.story({ args: { concept: revised as Concept, busy: true } });
