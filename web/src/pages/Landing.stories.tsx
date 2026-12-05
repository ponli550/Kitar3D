import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Landing } from './Landing';
import models from '../fixtures/models.json';
import fan from '../fixtures/agent.diy.done.json';
import work from '../../public/hi3d/work.json';
import fleet from '../fixtures/fleet.government.json';
import design from '../fixtures/upcycle.design.json';
import type { FleetData } from '../components/FleetReport';
import type { Design } from '../types';
import { fn } from 'storybook/test';
import type { ModelPart } from '../types';

const meta = preview.meta({ component: Landing, parameters: { layout: 'fullscreen' } });

// The device list is the backend's own list, captured.
export const WithDeviceList = meta.story({
  args: { models, sample: { category: fan.model.category, links: fan.model.links.map(l => ({ ...l, status: 'ok', highlight: false })) as ModelPart[] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Check one item' })).toHaveAttribute('href', '#/item');
    await expect(canvas.getByText(models[0].category)).toBeVisible();
  },
});
/** With the Hi3D section. Its 3D model file is fetched only when the section nears the screen. */
export const WithHi3dWork = meta.story({
  args: { ...WithDeviceList.input.args, work },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Made with Hi3D' })).toBeInTheDocument();
  },
});
/** The organisations strip: the captured list and the server's captured report for it. */
export const WithOrganisationExample = meta.story({
  args: { ...WithDeviceList.input.args, example: { input: fleet.input_csv, report: fleet as unknown as FleetData } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'For organisations' })).toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: 'Check your own list' })).toHaveAttribute('href', '#/assets');
  },
});
const d = design.design as unknown as Design;
export const WithASavedRecipe = meta.story({
  args: { ...WithDeviceList.input.args, onRemoveSaved: fn(), saved: [{ id: d.id, title: d.title, what_it_is: d.what_it_is, pieces: d.pieces.length, steps: d.steps.length, tools: d.tools, saved_at: '2026-12-06T00:00:00.000Z' }] },
  play: async ({ canvas }) => { await expect(canvas.getByRole('region', { name: 'Saved recipes' })).toBeInTheDocument(); },
});
export const AskingTheServer = meta.story({ args: { models: null } });
export const ServerDown = meta.story({ args: { models: null, serverDown: true } });
