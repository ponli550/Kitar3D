import preview from '../../.storybook/preview';
import { DecisionBadge } from './DecisionBadge';

const meta = preview.meta({ component: DecisionBadge });
export const AI = meta.story({ args: { kind: 'ai' } });
export const Code = meta.story({ args: { kind: 'code' } });
export const InputOrOutput = meta.story({ args: { kind: 'io' } });
