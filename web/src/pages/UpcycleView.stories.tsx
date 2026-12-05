import { expect, fn } from 'storybook/test';
import preview from '../../.storybook/preview';
import { UpcycleView } from './UpcycleView';
import type { Concept, UpcycleRun } from '../types';
import notWorth from '../fixtures/agent.not-worth.start.json';
import inv from '../fixtures/upcycle.inventory.json';
import questions from '../fixtures/upcycle.questions.json';
import design from '../fixtures/upcycle.design.json';
import pass from '../fixtures/design-check.pass.json';
import refused from '../fixtures/design-check.electrical-part.json';
import concept from '../fixtures/concept.revised.json';
import needs from '../fixtures/hi3d.needs-approval.json';
import balance from '../fixtures/hi3d.balance.json';
import usage from '../fixtures/hi3d.usage.json';
import type { Hi3dQuote, Hi3dUsage } from '../types';

const options = { materials: inv.materials, tools: inv.tools };
const u = (x: unknown) => x as UpcycleRun;
const meta = preview.meta({
  component: UpcycleView,
  parameters: { layout: 'fullscreen' },
  args: {
    handover: notWorth.handover, options, inventoryNote: inv.note, inventory: options, run: null, check: null, concept: null,
    onInventory: fn(), onStart: fn(), onAnswer: fn(), onConcept: fn(), onRevise: fn(), onApprove: fn(), onBack: fn(),
  },
});

export const StockCheck = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Start designing' }));
    await expect(args.onStart).toHaveBeenCalled();
  },
});
export const StockListLoading = meta.story({ args: { options: null } });
export const BackendPartMissing = meta.story({ args: { options: null, error: "This backend does not have /api/upcycle/inventory yet. That part of the team's work is not merged into the running server." } });
export const AgentAsks = meta.story({ args: { run: u(questions) } });
export const DesignPassed = meta.story({
  args: { run: u(design), check: pass },
  play: async ({ canvas }) => { await expect(canvas.getByRole('button', { name: 'Draw the concept' })).toBeEnabled(); },
});
// The check result is the captured refusal of the same design with the fan motor added as a piece.
export const DesignRefused = meta.story({
  args: { run: u(design), check: refused },
  play: async ({ canvas }) => { await expect(canvas.queryByRole('button', { name: 'Draw the concept' })).toBeNull(); },
});
export const ConceptReview = meta.story({ args: { run: u(design), check: pass, concept: concept as Concept } });
const make3d = { quote: null, balance: null, task: null, usage: usage as Hi3dUsage, onQuote: fn(), onApprove: fn() };
export const AcceptedDecide3D = meta.story({
  args: { run: u(design), check: pass, concept: concept as Concept, approved: true, make3d },
  play: async ({ canvas }) => { await expect(canvas.getByRole('region', { name: 'Make a 3D model' })).toBeVisible(); },
});
// The real quote against the real balance of the team's Hi3D API account when captured.
export const AcceptedPriceShown = meta.story({ args: { run: u(design), check: pass, concept: concept as Concept, approved: true, make3d: { ...make3d, quote: needs.quote as Hi3dQuote, balance: balance.credits } } });
