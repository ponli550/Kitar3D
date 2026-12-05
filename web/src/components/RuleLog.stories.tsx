import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { RuleLog } from './RuleLog';
import type { RuleEntry } from '../types';
import upcycle from '../fixtures/laptop.upcycle.json';
import ask from '../fixtures/fan.repair.ask-unplug.json';
import denied from '../fixtures/fan.repair.denied.json';
import approved from '../fixtures/fan.repair.approved.json';

const meta = preview.meta({ component: RuleLog });
const log = (f: { hook_log: unknown }) => f.hook_log as RuleEntry[];

export const Rewritten = meta.story({
  args: { entries: log(upcycle) },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Sealed parts are not opened')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: /rules that passed/ }));
    await expect(canvas.getByText('Numbers need a source')).toBeVisible();
  },
});
export const AskedTheUser = meta.story({ args: { entries: log(ask) } });
export const Denied = meta.story({ args: { entries: log(denied) } });
export const AllPassed = meta.story({ args: { entries: log(approved) } });
export const Empty = meta.story({ args: { entries: [] } });
