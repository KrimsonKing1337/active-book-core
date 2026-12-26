import {
  StrictMode,
  use,
  useEffect,
  useImperativeHandle,
  useState,
} from 'react';

import { createRoot } from 'react-dom/client';

import type {
  EffectAutoPlay,
  VisualEffectRegistration,
  VisualRendererProps,
} from '@active-book/types';

import { StoreProvider, store } from '@store';
import { mainActions } from '@store/main';

import { createBuiltinRegistration, createVisualEffects } from '@controllers/visualEffects';

import { AppWrapper } from '@components';
import { AppModeContext } from '@components/App/AppModeContext';

import '@active-book/common/styles';
import '../../src/styles/styles.scss';

const calls: string[] = [];
const gate = () => {
  let release = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });

  return { promise, release: () => release() };
};

const first = gate();
const blocked = gate();
const late = gate();

const Renderer = ({ id, ref }: VisualRendererProps) => {
  useImperativeHandle(ref, () => ({
    play: () => {
      calls.push(`${id}:play`);
    },
    pause: () => {
      calls.push(`${id}:pause`);
    },
    stop: () => {
      calls.push(`${id}:stop`);
    },
  }), [id]);

  return <span data-custom={id} />;
};

const Invalid = ({ ref }: VisualRendererProps) => {
  // Deliberately simulate a library authored without TypeScript.
  useImperativeHandle(ref, () => ({ play: () => {} }) as never, []);

  return <span data-invalid-renderer />;
};

const LateHandle = (props: VisualRendererProps) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    void late.promise.then(() => {
      if (mounted) {
        setReady(true);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  return ready && (
    <Renderer {...props} />
  );
};

const AwaitPage = ({ gate, name }: {
  gate: Promise<void>;
  name: string
}) => {
  use(gate);

  return (
    <p data-visual-page={name}>
      {name}
    </p>
  );
};

const lifetime: VisualEffectRegistration['lifetime'] = {
  type: 'range',
  range: [
    { from: 1, to: 1 },
    { from: 3, to: 3 },
    { from: 5, to: 5 },
  ],
};

type CustomOptions = {
  autoPlay: EffectAutoPlay;
  definitionId?: string;
};

const registerCustom = (id: string, { autoPlay, definitionId = 'test' }: CustomOptions) => ({
  effect: {
    id,
    autoPlay,
    definitionId,
    params: {},
    placement: { region: 'storyViewport' },
    depth: { plane: 'aboveNarrative' },
  },
  lifetime,
} satisfies VisualEffectRegistration);

const registrations: VisualEffectRegistration[] = [
  registerCustom('range', { autoPlay: 'onRangeEnter' }),
  registerCustom('page', { autoPlay: 'onPageEnter' }),
  registerCustom('manual', { autoPlay: 'never' }),
  registerCustom('late', { autoPlay: 'onRangeEnter', definitionId: 'late' }),
  registerCustom('invalid', { autoPlay: 'onRangeEnter', definitionId: 'invalid' }),
  createBuiltinRegistration({
    type: 'background',
    lifetime,
    options: {
      id: 'movie',
      kind: 'video',
      autoPlay: 'never',
      video: {
        id: 'movie',
        src: '/tests/unifiedVisualEffects/movie.webm',
        loop: false,
      },
    },
  }),
];

for (const preset of ['police', 'caramel'] as const) {
  registrations.push(createBuiltinRegistration({
    type: 'frame',
    lifetime,
    options: {
      id: preset,
      kind: 'shadow',
      autoPlay: 'never',
      shadow: {
        id: preset,
        sides: ['left', 'right'],
        animation: {
          preset,
          duration: 300,
          iterations: 2,
        },
      },
    },
  }));
}

registrations.push(createBuiltinRegistration({
  type: 'frame',
  lifetime,
  options: {
    id: 'scroll',
    kind: 'text',
    autoPlay: 'never',
    text: {
      id: 'scroll',
      leftText: 'First',
      rightText: 'Second',
      animation: { preset: 'scroll', duration: 1500 },
    },
  },
}));

const visualEffects = createVisualEffects({
  pages: 5,
  definitions: [
    {
      id: 'test',
      Renderer,
      defaultParams: {},
    },
    {
      id: 'late',
      Renderer: LateHandle,
      defaultParams: {},
    },
    {
      id: 'invalid',
      Renderer: Invalid,
      defaultParams: {},
    },
  ],
});

for (const registrationCur of registrations) {
  visualEffects.register(registrationCur);
}

Object.assign(window, {
  visualPlayback: {
    calls,
    visualEffects,
    main: () => store.getState().main,
    navigate: (page: number) => store.dispatch(mainActions.setPage(page)),
    releaseFirst: first.release,
    releaseLate: late.release,
  },
});

const query = new URLSearchParams(location.search);
let mode: 'reader' | 'editor' = 'reader';

if (query.has('editor')) {
  mode = 'editor';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppModeContext value={mode}>
      <StoreProvider>
        <AppWrapper
          visualEffects={visualEffects}
          initialPageId="first"
          config={{
            id: 'visual-playback-test',
            pages: 5,
            defaultTheme: 'dark',
          }}
          tableOfContents={[]}
          storyPages={[
            { id: 'first', content: <AwaitPage gate={first.promise} name="first" /> },
            { id: 'blocked', content: <AwaitPage gate={blocked.promise} name="blocked" /> },
            {
              id: 'third',
              content: (
                <p data-visual-page="third">
                  Third
                </p>
              ),
            },
            {
              id: 'outside',
              content: (
                <p data-visual-page="outside">
                  Outside
                </p>
              ),
            },
            {
              id: 'last',
              content: (
                <p data-visual-page="last">
                  Last
                </p>
              ),
            },
          ]}
        />
      </StoreProvider>
    </AppModeContext>
  </StrictMode>,
);
