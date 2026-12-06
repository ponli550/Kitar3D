import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';
import { EndScenes, type EndScenesData } from './EndScenes';
import scenes from '../../public/hi3d/scenes.json';

const data = scenes as EndScenesData;
const meta = preview.meta({ component: EndScenes, args: { data } });

/** The real Hi3D jobs, read from the file the page itself loads. */
export const BurnedAndDumped = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Illustration · not recommended/)).toBeVisible();
    await expect(canvas.getByRole('heading', { name: 'Burned in the open' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: 'Dumped in a landfill' })).toBeVisible();
    await expect(canvas.getByText(/60fefbe96b6548b98d98577732e2df98/)).toBeVisible();
  },
});

/** Before a 3D job has finished, the scene shows its picture and says so. */
export const PicturesOnly = meta.story({
  args: { data: { ...data, scenes: data.scenes.map(s => ({ ...s, model: null })) } },
  play: async ({ canvas }) => { await expect(canvas.getAllByText(/3D model is not made yet/).length).toBe(2); },
});
