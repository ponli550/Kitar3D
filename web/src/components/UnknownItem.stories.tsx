import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { UnknownItem } from './UnknownItem';
import type { Analysis } from '../types';
import kettle from '../fixtures/analyze.unknown.json';
import fridge from '../fixtures/analyze.unknown.fridge.json';
import kettleIdeas from '../fixtures/ideas.kettle.json';
import fridgeIdeas from '../fixtures/ideas.fridge.json';
import type { CombineMake, IdeaMaking, Ideas } from '../types';
import mk from '../fixtures/combine.make.json';

// The server's own answer for "Cerek elektrik saya tidak panas lagi", captured with the real AI.
const analysis = kettle as unknown as Analysis;
const meta = preview.meta({ component: UnknownItem, args: { analysis, onReset: fn(), onIdeas: fn() } });

/** A device with no parts file still ends in something the owner can do. */
export const ElectricKettle = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'electric kettle' })).toBeVisible();
    await expect(canvas.getByText(/Do not open it/)).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'E-waste collection centres near you' })).toHaveAttribute('href', expect.stringContaining('google.com/maps'));
    await userEvent.click(canvas.getByRole('button', { name: 'Start over' }));
    await expect(args.onReset).toHaveBeenCalled();
  },
});

/** When the AI cannot name the item at all, the card says so instead of showing a name. */
export const NotRecognised = meta.story({
  args: { analysis: { ...analysis, item: { ...analysis.item, category: 'unknown', notes: undefined } } },
  play: async ({ canvas }) => { await expect(canvas.getByRole('heading', { name: 'Item not recognised' })).toBeVisible(); },
});

/** Before ideas are asked for: the catalogue's warnings and one button. */
export const CatalogueWarnings = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText(/Found in the catalogue of \d+ kinds as:/)).toBeVisible();
    await expect(canvas.getByText(/Has a heating element/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Get upcycle ideas' }));
    await expect(args.onIdeas).toHaveBeenCalled();
  },
});

/** The real AI answer for the kettle: every idea drawn by code, with search links and no price. */
export const KettleIdeas = meta.story({
  args: { ideas: kettleIdeas as unknown as Ideas },
  play: async ({ canvas }) => {
    const ideas = kettleIdeas as unknown as Ideas;
    await expect(canvas.getAllByRole('img', { name: /Diagram drawn by code/ })).toHaveLength(ideas.ideas.length);
    await expect(canvas.getByRole('heading', { name: ideas.ideas[0].title })).toBeVisible();
    await expect(canvas.queryByText(/RM\s?\d/)).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Ask for new ideas' })).toBeEnabled();
  },
});

/** A fridge holds refrigerant: code refuses, the AI is never asked, and there is no button to try again. */
export const FridgeRefused = meta.story({
  args: { analysis: fridge as unknown as Analysis, ideas: fridgeIdeas as unknown as Ideas },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('No upcycling for this one.')).toBeVisible();
    await expect(canvas.getByText(/The AI was not asked/)).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /ideas/ })).toBeNull();
  },
});

export const AskingForIdeas = meta.story({
  args: { busy: true },
  play: async ({ canvas }) => { await expect(canvas.getByRole('button', { name: 'Thinking…' })).toBeDisabled(); },
});

const kIdeas = kettleIdeas as unknown as Ideas;
const making = (make: Partial<CombineMake> | null, ownAccount = true): IdeaMaking => ({
  ownAccount, make: make && { title: kIdeas.ideas[0].title, pictureQuote: null, picture: null, modelQuote: null, model: null, ...make }, onMake: fn(), onSpend: fn(), onModelPrice: fn(), onClose: fn(),
});

/** Signed in to Hi3D: each idea can be made as a picture, then a 3D model. Choosing one only asks for the price. */
export const IdeasCanBeMade = meta.story({
  args: { ideas: kIdeas, making: making(null) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: `Make this one: picture, then 3D (${kIdeas.ideas[0].title})` }));
    await expect(args.making!.onMake).toHaveBeenCalledWith(kIdeas.ideas[0]);
  },
});

/** Not signed in: the ideas link to Settings and nothing can be spent. */
export const IdeasNeedHi3dAccount = meta.story({
  args: { ideas: kIdeas, making: making(null, false) },
  play: async ({ canvas }) => { await expect(canvas.getAllByRole('link', { name: /connect your own Hi3D account/ })[0]).toHaveAttribute('href', '#/settings'); },
});

/** The picture's price is shown under the chosen idea; the fixture's prices are the ones Hi3D quoted on 6 Dec 2026. */
export const IdeaPicturePrice = meta.story({
  args: { ideas: kIdeas, making: making({ pictureQuote: mk.pictureQuote }) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Spend 4 credits on the picture' }));
    await expect(args.making!.onSpend).toHaveBeenCalled();
  },
});
