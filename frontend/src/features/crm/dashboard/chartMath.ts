/**
 * Small sums for the dashboard's charts, kept apart from the drawing so they
 * can be tested without a browser.
 */

/** Four round ticks from 0 that reach `max`, such as 0, 50K, 100K and 150K for 141,700. */
export function niceTicks(max: number, steps = 3): number[] {
  const rough = Math.max(max, steps) / steps;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((candidate) => candidate >= rough)!;
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
}

/** The index of the month with the most revenue, the earliest on a tie, or -1 when nothing was won. */
export function bestMonthIndex(months: { revenue: number }[]): number {
  let best = -1;
  months.forEach((month, i) => {
    if (month.revenue > 0 && (best === -1 || month.revenue > months[best].revenue)) best = i;
  });
  return best;
}

/** The won and lost chart's ticks: even numbers from the most lost (below zero) to the most won. */
export function wonLostTicks(mostWon: number, mostLost: number): number[] {
  const step = Math.max(mostWon, mostLost) > 8 ? Math.ceil(Math.max(mostWon, mostLost) / 8) * 2 : 2;
  const top = Math.max(step, Math.ceil(mostWon / step) * step);
  const bottom = Math.max(step, Math.ceil(mostLost / step) * step);
  const ticks: number[] = [];
  for (let tick = -bottom; tick <= top; tick += step) ticks.push(tick);
  return ticks;
}

/** The widths, in pixels, of each stage's words on one line and of its part of the bar. */
export type Fit = { words: number[]; parts: number[] };

/**
 * Whether the open pipeline's words go in four equal columns rather than under
 * their parts of the bar (choice 15): when a stage's words are wider than its
 * part, as measured in the browser, or else when any part is under 15% of the bar.
 */
export function wordsInEqualColumns(values: number[], fit?: Fit): boolean {
  if (fit && fit.parts.length === values.length && fit.parts.every((part) => part > 0)) {
    return fit.words.some((words, i) => words > fit.parts[i]);
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total === 0) return true;
  return values.some((value) => value / total < 0.15);
}
