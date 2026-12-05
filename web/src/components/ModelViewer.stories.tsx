import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';
import { ModelViewer } from './ModelViewer';
import work from '../../public/hi3d/work.json';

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
