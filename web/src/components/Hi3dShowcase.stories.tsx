import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';
import { Hi3dShowcase } from './Hi3dShowcase';
import work from '../../public/hi3d/work.json';

const meta = preview.meta({ component: Hi3dShowcase, args: { work } });

/** The two real Hi3D jobs behind the demo object, read from the file the page itself loads. */
export const PictureAndModel = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/49 credits · 2 jobs/)).toBeVisible();
    await expect(canvas.getByRole('img', { name: /Concept picture/ })).toBeVisible();
    await expect(canvas.getByText(/284aa4cacd524f3998f6880df477c647/)).toBeVisible();
    await expect(await canvas.findByRole('img', { name: /3D model/ })).toBeVisible();
  },
});
