import type { ReactNode, Ref } from 'react';

import type {
  AudioEffect,
  HardwareEffect,
  VisualEffectDefinition,
  VisualEffectRegistration,
} from '@active-book/types';

import type {
  Config,
  TableOfContents,
  ThemeOptions,
} from '@types';

import type { VisualEffects } from '@controllers/visualEffects';

import type { VisualSurfaceItem } from '@components/VisualSurfaces';

export type StoryPage = {
  id: string;
  content: ReactNode;
  /** Optional segment to select when this page is presented on each visit. */
  initialSegmentId?: string | null;
};

export type AppWrapperProps = {
  storyPages: readonly StoryPage[];
  initialPageId?: string | null;
  withoutToolbar?: boolean;
  config: Config;
  previewTheme?: ThemeOptions;
  /** URL of the bundled Lottie player. Defaults to /vendors/dotlottie-player.wasm. */
  lottieWasmUrl?: string;
  bookKey?: string | number;
  hiddenVisualEffects?: readonly string[];
  /** Preview selection only; ignored in reader mode. */
  selectedVisualEffectId?: string | null;
  registrations?: readonly VisualEffectRegistration[];
  definitions?: readonly VisualEffectDefinition[];
  /** Internal input for the book audio owner. */
  audioDescriptions?: readonly AudioEffect<number>[];
  hardwareEffects?: readonly HardwareEffect[];
  tableOfContents: TableOfContents;
  editorTools?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  visualSurfaces?: readonly VisualSurfaceItem[];
  visualEffects?: VisualEffects;
};
