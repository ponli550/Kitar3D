import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { DesignReview } from './DesignReview';
import type { DesignReviewResult } from '../types';
import fx from '../fixtures/design-review.json';

const meta = preview.meta({ component: DesignReview });
const real = fx.problemsRemain as DesignReviewResult;

/** A real review: after one redraft the reviewer still names problems, and the best-scoring draft is the one shown. */
export const ProblemsRemain = meta.story({
  args: { review: real },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/still sees/)).toBeVisible();
    await expect(canvas.getByText(/sent the design back to the designer once/)).toBeVisible();
    await expect(canvas.getByText(/cannot change the code check/)).toBeVisible();
  },
});

/** No low score: nothing was sent back. Layout example written by hand. */
export const NoSeriousProblem = meta.story({
  args: { review: fx.good as DesignReviewResult },
  play: async ({ canvas }) => { await expect(canvas.getByText('The reviewer found no serious problem.')).toBeVisible(); await expect(canvas.queryByText(/sent the design back/)).toBeNull(); },
});

/** The user stated no wish, so that score is not given. Layout example written by hand. */
export const NoWishStated = meta.story({
  args: { review: fx.noWish as DesignReviewResult },
  play: async ({ canvas }) => { await expect(canvas.getByText(/n\/a/)).toBeVisible(); await expect(canvas.getByText(/you stated no wish/)).toBeVisible(); },
});

/** The reviewer failed or answered something else: the page says the design was not reviewed. */
export const NotReviewed = meta.story({
  args: { review: null },
  play: async ({ canvas }) => { await expect(canvas.getByText(/This design was not reviewed/)).toBeVisible(); },
});
