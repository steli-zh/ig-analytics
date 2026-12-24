// Shared by all trends: how sure a number is, and which messages to show as examples.

/** steps: from which sample size it is low, medium and high. Below the first one there is not enough data. */
export function confidence(n, [low, medium, high] = [10, 30, 100]) {
  return n >= high ? 'high' : n >= medium ? 'medium' : n >= low ? 'low' : null;
}

/** A few items from the whole list, not only from its start. */
export const spread = (list, n) => (list.length <= n ? list
  : Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]));
