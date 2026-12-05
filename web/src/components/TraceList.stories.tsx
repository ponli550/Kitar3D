import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { TraceList } from './TraceList';
import type { TraceEntry } from '../types';
import done from '../fixtures/agent.diy.done.json';
import asked from '../fixtures/agent.unclear.question.json';
import handoff from '../fixtures/agent.unclear.handoff.json';
import notWorth from '../fixtures/agent.not-worth.start.json';

const meta = preview.meta({ component: TraceList });
const t = (x: { trace: unknown }) => x.trace as TraceEntry[];

export const Empty = meta.story({ args: { trace: [], maxSteps: done.max_steps } });
export const Running = meta.story({ args: { trace: t(asked).slice(0, 1), maxSteps: asked.max_steps, running: true } });
export const RepairApproved = meta.story({
  args: { trace: t(done), maxSteps: done.max_steps },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(done.trace.length);
    await expect(canvas.getByText('you')).toBeVisible();
  },
});
export const AskedThenHandedOff = meta.story({ args: { trace: t(handoff), maxSteps: handoff.max_steps } });
export const RuleStoppedTheRepair = meta.story({ args: { trace: t(notWorth), maxSteps: notWorth.max_steps } });
