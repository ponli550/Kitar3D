import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { JobCard } from './JobCard';
import handoff from '../fixtures/agent.unclear.handoff.json';

const meta = preview.meta({ component: JobCard });

export const SymptomNotMatched = meta.story({
  args: { card: handoff.job_card },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(handoff.job_card.reason)).toBeVisible();
    await expect(canvas.getByText(handoff.job_card.answers[0].answer)).toBeVisible();
  },
});
export const NothingAsked = meta.story({ args: { card: { ...handoff.job_card, answers: [] } } });
