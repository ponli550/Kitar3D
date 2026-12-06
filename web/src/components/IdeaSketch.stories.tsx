import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { IdeaSketch } from './IdeaSketch';

const meta = preview.meta({ component: IdeaSketch, args: { shape: 'cylinder', addOns: ['plant', 'rope', 'paint'], title: 'Kettle planter' } });

/** A cylinder from the catalogue with three add-ons the AI picked. */
export const PlanterOnACylinder = meta.story({
  play: async ({ canvas }) => { await expect(canvas.getByRole('img', { name: /Diagram drawn by code for Kettle planter: an upright round body with plant, rope wrap, painted pattern/ })).toBeVisible(); },
});
export const CaddyOnABox = meta.story({ args: { shape: 'box', addOns: ['legs', 'hooks', 'label'], title: 'Tool caddy' } });
export const ShelfOnATallBox = meta.story({ args: { shape: 'tall_box', addOns: ['shelf', 'cushion', 'stationery'], title: 'Side table' } });
export const HangingRound = meta.story({ args: { shape: 'round', addOns: ['hanging', 'paint'], title: 'Wall piece' } });
export const FlatAndLong = meta.story({ args: { shape: 'flat', addOns: ['legs', 'plant'], title: 'Plant stand' } });
/** An item the catalogue does not hold gets a plain outline, and the label says so. */
export const NotInTheCatalogue = meta.story({
  args: { shape: null, addOns: [], title: 'Mystery gadget' },
  play: async ({ canvas }) => { await expect(canvas.getByRole('img', { name: /the item is not in the catalogue/ })).toBeVisible(); },
});
