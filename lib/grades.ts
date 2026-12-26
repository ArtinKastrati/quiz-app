/**
 * School grades (1–5) from the share of right answers. Each teacher sets
 * their own limits; they are remembered on this device.
 */

/** Lowest percentage for a 2, 3, 4 and 5. */
export type GradeLimits = [number, number, number, number];
export const DEFAULT_LIMITS: GradeLimits = [40, 55, 70, 85];

export function gradeFor(percentage: number, limits: GradeLimits = DEFAULT_LIMITS): number {
  return 1 + limits.filter((l) => percentage >= l).length;
}

/** Limits must rise, between 1 and 100. */
export function limitsOk(limits: number[]): limits is GradeLimits {
  return limits.length === 4 && limits.every((l, i) => Number.isInteger(l) && l >= 1 && l <= 100 && (i === 0 || l > limits[i - 1]));
}

const KEY = "quizzo-grade-limits";

export function loadLimits(): GradeLimits {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(saved) && limitsOk(saved) ? saved : DEFAULT_LIMITS;
  } catch {
    return DEFAULT_LIMITS;
  }
}

export function saveLimits(limits: GradeLimits) {
  try {
    localStorage.setItem(KEY, JSON.stringify(limits));
  } catch {}
}
