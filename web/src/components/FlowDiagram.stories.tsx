import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { FlowDiagram } from './FlowDiagram';
import { diagnosisFlow, upcycleFlow, upcycleRows, withStates } from './flows';
import analyzed from '../fixtures/fan.analyze.json';
import denied from '../fixtures/fan.repair.denied.json';

const meta = preview.meta({ component: FlowDiagram });

export const DiagnosisIdle = meta.story({ args: { title: 'Diagnosis', rows: diagnosisFlow } });

// The item line comes from a captured backend response.
export const DiagnosisRunning = meta.story({
  args: {
    title: 'Diagnosis',
    rows: withStates(diagnosisFlow, { input: 'done', diagnosis: 'running' }, { input: `Item: ${analyzed.item.category}` }),
  },
});

export const DiagnosisNotWorthFixing = meta.story({
  args: {
    title: 'Diagnosis',
    rows: withStates(
      diagnosisFlow,
      { input: 'done', diagnosis: 'done', rules: 'done', diy: 'skipped', shop: 'skipped', 'not-worth': 'done', teardown: 'skipped', 'job-card': 'skipped', upcycle: 'running' },
      { rules: denied.hook_log.find(l => l.decision === 'deny')?.reason ?? '' },
    ),
  },
});

export const UpcycleIdle = meta.story({ args: { title: 'Upcycling', rows: upcycleFlow } });

export const UpcycleDesignRefused = meta.story({
  args: {
    title: 'Upcycling',
    rows: withStates(upcycleFlow, { 'not-worth': 'done', electrical: 'done', safe: 'done', inventory: 'done', agent: 'done', check: 'denied', concept: 'skipped', review: 'skipped', hi3d: 'skipped', steps: 'skipped' }),
  },
});

/** No picture service is connected to this site: the concept step is marked as not available here, not as stopped. */
export const UpcycleNoPictureService = meta.story({
  args: {
    title: 'Upcycling',
    rows: upcycleRows('concept', { checked: true, imageState: 'unavailable', imageMessage: 'No picture service is connected to this site, so no concept picture is drawn. The design is still saved.' }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('not available here')).toBeVisible();
    await expect(canvas.queryByText('stopped')).toBeNull();
  },
});
