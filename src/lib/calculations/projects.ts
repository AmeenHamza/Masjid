import { toAmount } from './money';

/** `percent` is null when there is no target, and then no progress bar is shown. */
export function getProjectProgress(project: { collectedAmount?: unknown; targetAmount?: unknown }) {
  const collected = Math.max(0, toAmount(project.collectedAmount));
  const target = Math.max(0, toAmount(project.targetAmount));
  return {
    collected,
    target,
    remaining: Math.max(0, target - collected),
    percent: target > 0 ? Math.floor((collected / target) * 100) : null
  };
}
