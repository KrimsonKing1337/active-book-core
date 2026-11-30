import { createContext } from 'react';

import type { HardwarePlayback } from '@active-book/types';

export type HardwareRegistry = Map<string, HardwarePlayback>;

export const HardwareEffectsContext = createContext<HardwareRegistry | null>(null);
