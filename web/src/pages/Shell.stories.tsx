import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Shell } from './Shell';

const meta = preview.meta({ component: Shell, parameters: { layout: 'fullscreen' }, args: { route: 'item', children: <p>Page content goes here.</p> } });

export const ServerOnStandInAi = meta.story({
  args: { server: { llm: 'mock' } },
  play: async ({ canvas }) => { await expect(canvas.getByRole('link', { name: 'One item' })).toHaveAttribute('aria-current', 'page'); },
});
export const ServerOnRealAi = meta.story({ args: { server: { llm: 'ilmu' }, route: 'assets' } });
export const ServerChecking = meta.story({ args: { server: null } });
export const ServerDown = meta.story({ args: { server: 'down', route: 'about' } });
