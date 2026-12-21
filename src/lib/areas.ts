import type { Pattern } from './exercises';

export type Area = 'fitness' | 'recovery' | 'prevention';
export const AREAS: Area[] = ['fitness', 'recovery', 'prevention'];

/** Ordnet ein Bewegungsmuster einem der drei Bereiche zu (Train, Recover, Prevent). */
export function areaOfPattern(pattern: Pattern): Area {
  if (pattern === 'mobility' || pattern === 'office') return 'recovery';
  if (pattern === 'core') return 'prevention';
  return 'fitness';
}
