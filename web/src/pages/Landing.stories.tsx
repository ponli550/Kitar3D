import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Landing } from './Landing';
import models from '../fixtures/models.json';
import fan from '../fixtures/agent.diy.done.json';
import work from '../../public/hi3d/work.json';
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
export const AskingTheServer = meta.story({ args: { models: null } });
export const ServerDown = meta.story({ args: { models: null, serverDown: true } });
