import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';
import { ConnectorGuide } from './ConnectorGuide';
import work from '../../public/hi3d/work.json';

const meta = preview.meta({ component: ConnectorGuide });

/** With the team's two real jobs as the worked example. */
export const WithRecordedRun = meta.story({
  args: { recorded: work.jobs },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('https://agent.hi3d.ai/mcp')).toBeVisible();
    await expect(canvas.getAllByRole('listitem').length).toBe(7 + work.jobs.length);
    await expect(canvas.getByText(new RegExp(work.jobs[1].task_id))).toBeVisible();
  },
});

export const StepsOnly = meta.story({});
