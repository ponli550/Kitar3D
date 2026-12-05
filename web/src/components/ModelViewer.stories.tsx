import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';
import { ModelViewer } from './ModelViewer';
import work from '../../public/hi3d/work.json';
import fan from '../fixtures/agent.diy.done.json';
import type { ModelPart } from '../types';

const parts = fan.model.links.map(l => ({ ...l, status: 'ok', highlight: false })) as ModelPart[];

const meta = preview.meta({ component: ModelViewer, args: { title: work.title, credit: 'drag to turn' } });

/** The real model: Hi3D job 284aa4ca…, made from the concept picture. */
export const GeneratedModel = meta.story({
  args: { src: work.model },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: /3D model/ })).toBeVisible();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
});

export const FileMissing = meta.story({
  args: { src: '/hi3d/does-not-exist.glb' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('alert', {}, { timeout: 10000 })).toHaveTextContent('could not be loaded');
  },
});

/** No model file: the flat parts diagram from the device's parts list, with the current step's part marked. */
export const NoModelFallsBackToParts = meta.story({
  args: { src: null, title: fan.model.category, parts, activePart: parts[0].name },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('img', { name: /3D model/ })).toBeNull();
    await expect(canvas.getAllByText(new RegExp(parts[0].name.replace(/_/g, ' '), 'i')).length).toBeGreaterThan(0);
  },
});

export const NothingToShow = meta.story({ args: { src: null, title: 'Unknown item' } });
