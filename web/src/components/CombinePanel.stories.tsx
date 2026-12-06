import { expect, fn, waitFor } from 'storybook/test';
import preview from '../../.storybook/preview';
import { CombinePanel, EXAMPLE_SET } from './CombinePanel';
import type { Combined } from '../types';
import six from '../fixtures/combine.six.json';
import improved from '../fixtures/combine.improved.json';
import tooFew from '../fixtures/combine.too-few.json';
import mk from '../fixtures/combine.make.json';
import type { CombineMake, CombineMaking } from '../types';

const first = six as Combined;
const second = improved as unknown as Pick<Combined, 'ideas' | 'dropped'>;
const file = async (_src: string, name: string) => new File(['example'], name, { type: 'image/jpeg' });
const meta = preview.meta({ component: CombinePanel, args: { onCombine: fn(), onImprove: fn(), onClear: fn() } });

export const Empty = meta.story({
  play: async ({ canvas }) => { await expect(canvas.getByRole('button', { name: 'Combine these' })).toBeDisabled(); },
});

/** The example set adds six photos, and all six are sent. */
export const ExampleSetSent = meta.story({
  args: { loadPhoto: fn(file) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: `Try ${EXAMPLE_SET.length} example photos` }));
    await expect(await canvas.findByRole('img', { name: /Photo 6:/ })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Remove photo 6' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Combine these' }));
    await expect(args.onCombine).toHaveBeenCalledOnce();
    await expect((args.onCombine as ReturnType<typeof fn>).mock.calls[0][0]).toHaveLength(5);
  },
});

export const Reading = meta.story({ args: { busy: true } });

/** Six photos: the microwave is refused by code, the rest are joined, and ideas that broke a rule are listed. */
export const SixItems = meta.story({
  args: { result: first },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('Refused')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Improve these ideas' }));
    await expect(args.onImprove).toHaveBeenCalled();
  },
});

/** After the second look: the same items, the rewritten ideas. */
export const AfterSecondLook = meta.story({ args: { result: { ...first, ideas: second.ideas, dropped: second.dropped, improved: true, message: null } } });

/** A microwave and a kettle: only one may be used, so code stops before the AI is asked for ideas. */
export const TooFewAllowed = meta.story({
  args: { result: tooFew as Combined },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Fewer than two');
    await expect(canvas.queryByRole('button', { name: /Improve/ })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Start again with other photos' }));
    await expect(args.onClear).toHaveBeenCalled();
  },
});

export const ServerError = meta.story({ args: { error: 'The server did not answer. Check that the backend is running, then try again.' } });

const one = first.ideas[0].title;
const making = (make: Partial<CombineMake> | null, ownAccount = true): CombineMaking => ({
  ownAccount, make: make && { title: one, pictureQuote: null, picture: null, modelQuote: null, model: null, ...make }, onMake: fn(), onSpend: fn(), onModelPrice: fn(), onClose: fn(),
});

/** Not signed in to Hi3D: the idea links to Settings and nothing can be spent. */
export const MakeNeedsHi3dAccount = meta.story({
  args: { result: first, making: making(null, false) },
  play: async ({ canvas }) => { await expect(canvas.getAllByRole('link', { name: /connect your own Hi3D account/ })[0]).toHaveAttribute('href', '#/settings'); },
});

/** Signed in: choosing an idea asks for the price first. */
export const MakeChoose = meta.story({
  args: { result: first, making: making(null) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: `Make this one: picture, then 3D (${one})` }));
    await expect(args.making!.onMake).toHaveBeenCalledWith(first.ideas[0]);
  },
});

/** The price of the picture is shown; nothing is spent until the button with the number is pressed. */
export const MakePicturePrice = meta.story({
  args: { result: first, making: making({ pictureQuote: mk.pictureQuote }) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Spend 4 credits on the picture' }));
    await expect(args.making!.onSpend).toHaveBeenCalled();
  },
});
export const MakePictureBuilding = meta.story({ args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureBuilding }) } });

/** The picture is back: the model's price is asked for separately. */
export const MakePictureDone = meta.story({
  args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureDone }) },
  play: async ({ canvas, userEvent, args }) => {
    const img = canvas.getByRole<HTMLImageElement>('img', { name: /Concept picture of/ });
    await waitFor(() => expect(img.naturalWidth).toBeGreaterThan(0));
    await userEvent.click(canvas.getByRole('button', { name: 'Get the price for a 3D model' }));
    await expect(args.making!.onModelPrice).toHaveBeenCalled();
  },
});
export const MakeModelPrice = meta.story({
  args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureDone, modelQuote: mk.modelQuote }) },
  play: async ({ canvas }) => { await expect(canvas.getByRole('button', { name: 'Spend 45 credits on the 3D model' })).toBeEnabled(); },
});
export const MakeModelBuilding = meta.story({ args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureDone, modelQuote: mk.modelQuote, model: mk.modelBuilding }) } });
export const MakeModelFailed = meta.story({
  args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureDone, modelQuote: mk.modelQuote, model: mk.modelFailed }) },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('The picture was not accepted.');
    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    await expect(args.making!.onClose).toHaveBeenCalled();
  },
});

/** The picture failed: the reason is shown and no model price is offered. */
export const MakePictureFailed = meta.story({
  args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureFailed }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('The description was not accepted.');
    await expect(canvas.queryByRole('button', { name: /3D model/ })).toBeNull();
  },
});

/** The end: the picture and the 3D model made from it. */
export const MakeModelDone = meta.story({
  args: { result: first, making: making({ pictureQuote: mk.pictureQuote, picture: mk.pictureDone, modelQuote: mk.modelQuote, model: mk.modelDone }) },
  play: async ({ canvas }) => { await expect(canvas.queryByRole('button', { name: /Spend/ })).toBeNull(); },
});
