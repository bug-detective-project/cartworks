import { Init1764200000000 } from './1764200000000-Init.ts';
import { SplitAddress1764300000000 } from './1764300000000-SplitAddress.ts';

/** Every migration, in the order they run. A new one goes at the end. */
export const MIGRATIONS = [Init1764200000000, SplitAddress1764300000000];
