import {
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

import type {
  VisualEffectDefinition,
  VisualEffectRegistration,
  VisualRendererProps,
} from '@active-book/types';

import { createBuiltinRegistration } from '../../../src/controllers/visualEffects/utils/declarations';
import { BackgroundRenderer } from '../../../src/components/BackgroundEffects/components/BackgroundRenderer';
import { FrameRenderer } from '../../../src/components/FrameEffects/components/FrameRenderer';
import { AppModeContext } from '../../../src/components/App/AppModeContext';
import { AppWrapper } from '../../../src/components/AppWrapper';

import { EffectControls } from '../EffectControls';
import { EffectsPage } from '../EffectsPage';
import { metrics, VisualCounter } from '../VisualCounter';

const query = new URLSearchParams(location.search);
const compatibility = query.has('compat');
const ranges = [
  {
    from: 1,
    to: 2,
  },
  {
    from: 4,
    to: 4,
  },
];
const createDeclarations = () => {
  if (compatibility) {
    return [];
  }

  return [
    {
      id: 'range-background',
      type: 'background',
      range: ranges,
      options: {
        kind: 'component' as const,
      },
    },
    {
      id: 'range-image',
      type: 'background',
      range: ranges,
      options: {
        kind: 'image' as const,
        image: {
          id: 'range-picture',
          src: '/tests/unifiedVisualEffects/range-pattern.svg',
        },
      },
    },
    {
      id: 'range-video',
      type: 'background',
      range: ranges,
      options: {
        kind: 'video' as const,
        autoPlay: 'onRangeEnter' as const,
        video: {
          id: 'range-movie',
          src: '/tests/unifiedVisualEffects/movie.webm',
        },
      },
    },
    {
      id: 'range-frame',
      type: 'frame',
      range: ranges,
      options: {
        kind: 'component' as const,
      },
    },
    ...([
      'pulse',
      'police',
      'caramel',
    ] as const).map((preset) => ({
      id: `range-${preset}`,
      type: 'frame' as const,
      range: ranges,
      options: {
        kind: 'shadow' as const,
        autoPlay: 'onRangeEnter' as const,
        shadow: {
          id: preset,
          sides: ['left', 'right'] as ('left' | 'right')[],
          thickness: 60,
          animation: {
            preset,
            duration: 2000,
          },
        },
      },
    })),
  ];
};
const declarations = createDeclarations();

const useStaticPlayback = (ref: VisualRendererProps['ref']) => {
  useImperativeHandle(ref, () => ({
    play: () => {},
    pause: () => {},
    stop: () => {},
  }), []);
};
const CustomBackground = ({ ref, ...props }: VisualRendererProps) => {
  useStaticPlayback(ref);

  return (
    <BackgroundRenderer {...props}>
      <VisualCounter label="range-background-state" />
    </BackgroundRenderer>
  );
};
const CustomFrame = ({ ref, ...props }: VisualRendererProps) => {
  useStaticPlayback(ref);

  return (
    <FrameRenderer {...props}>
      <VisualCounter label="range-frame-state" />
    </FrameRenderer>
  );
};
const definitions: VisualEffectDefinition[] = [
  {
    id: 'custom.background',
    defaultParams: {},
    Renderer: CustomBackground,
  },
  {
    id: 'custom.frame',
    defaultParams: {},
    Renderer: CustomFrame,
  },
];
const registrations: VisualEffectRegistration[] = declarations.map((cur) => {
  const registration = createBuiltinRegistration({
    type: cur.type as 'background' | 'frame',
    options: { ...cur.options, id: cur.id },
    lifetime: { type: 'range', range: cur.range },
  });
  if (cur.id === 'range-background') {
    registration.effect.definitionId = 'custom.background';
  }
  if (cur.id === 'range-frame') {
    registration.effect.definitionId = 'custom.frame';
  }

  return registration;
});

export const EffectsBook = () => {
  const bookRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState(5);
  const [selectedVisualEffectId, setSelectedVisualEffectId] = useState<string | null>(null);
  window.realVisualMetrics = metrics;
  window.setRealPageCount = setPageCount;
  window.setSelectedRealVisualEffect = setSelectedVisualEffectId;
  const tools = (
    <>
      <EffectControls />
    </>
  );

  let mode: 'editor' | 'reader' = 'reader';

  if (query.get('mode') === 'editor') {
    mode = 'editor';
  }

  return (
    <AppModeContext value={mode}>
      <AppWrapper
        ref={bookRef}
        config={{
          id: 'real-visual-effects',
          pages: pageCount,
          defaultTheme: 'dark',
        }}
        storyPages={Array.from({ length: pageCount }, (_, index) => ({
          id: `page-${index + 1}`,
          content: <EffectsPage number={index + 1} />,
        }))}
        registrations={registrations}
        selectedVisualEffectId={selectedVisualEffectId}
        definitions={definitions}
        tableOfContents={[]}
        editorTools={tools}
      />
    </AppModeContext>
  );
};

declare global {
  interface Window {
    realVisualMetrics: typeof metrics;
    setRealPageCount: (count: number) => void;
    setSelectedRealVisualEffect: (id: string | null) => void;
  }
}
