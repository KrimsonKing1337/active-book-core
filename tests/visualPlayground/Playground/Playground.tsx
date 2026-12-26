import type { CSSProperties } from 'react';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { StoreProvider } from '@store';

import { createVisualEffects } from '@controllers/visualEffects';

import { AppModeContext } from '@components/App/AppModeContext';
import { AppWrapper } from '@components/AppWrapper';
import { BookApplicationSurface } from '@components/BookApplicationSurface';

import { type Settings, initialSettings } from '../@types';
import { Controls } from '../Controls';
import { PlaygroundPage } from '../PlaygroundPage';
import { Navigation } from '../Navigation';
import { definitionsFor, registrationsFor } from '../registrations';
import { playDemoCycle } from '../playDemoCycle';

import * as styles from './Playground.module.scss';

const config = {
  id: 'visual-playground',
  pages: 4,
  defaultTheme: 'dark' as const,
};

const demoColors: Partial<Record<Settings['demo'], string>> = {
  frame: '#70d9c5',
  smoke: '#bdced4',
  through: '#75e1d5',
  advancing: '#03050b',
  toolbar: '#b59cff',
};

const getDemoDefaults = (demo: Settings['demo']): Pick<Settings, 'color' | 'region' | 'composition'> => {
  let region: Settings['region'] = 'application';

  if (demo === 'frame') {
    region = 'storyViewportFrame';
  }

  return {
    color: demoColors[demo] ?? '#11131f',
    composition: 'single',
    region,
  };
};

export const Playground = () => {
  const [settings, setSettings] = useState(initialSettings);
  const [session] = useState(() => createVisualEffects({ pages: 4, definitions: definitionsFor() }));
  const [events, setEvents] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(true);
  const [page, setPage] = useState(1);
  const seenRef = useRef(new Set<string>());
  const abortRef = useRef<AbortController | null>(null);
  const loopRef = useRef(initialSettings.loop);
  const mountedRef = useRef(false);
  const registrations = useMemo(() => registrationsFor(settings), [settings]);
  const definitions = useMemo(definitionsFor, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    for (const { effect } of session.getSnapshot()) {
      session.getController(effect.id)?.playback?.stop();
    }
  }, [session]);

  const play = useCallback(() => {
    stop();
    setError('');
    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      let hasPlayed;

      do {
        hasPlayed = await playDemoCycle({
          session,
          registrations,
          demo: settings.demo,
          signal: controller.signal,
        });
      } while (hasPlayed && !controller.signal.aborted && loopRef.current);
    };

    void run().catch((reason) => {
      if (controller.signal.aborted) {
        return;
      }

      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        setError(String(reason));
      }

      stop();
    });
  }, [
    settings.demo,
    registrations,
    session,
    stop,
  ]);

  const pause = useCallback(() => {
    registrations.forEach(({ effect }) => session.getController(effect.id)?.playback?.pause());
  }, [registrations, session]);

  const resume = useCallback(() => {
    registrations.forEach(({ effect }) => {
      if (session.runs.read(effect.id)?.status === 'paused') {
        session.getController(effect.id)?.playback?.play();
      }
    });
  }, [registrations, session]);

  const change = useCallback((patch: Partial<Settings>) => {
    if (patch.loop !== undefined) {
      loopRef.current = patch.loop;
    }

    const requiresPlaybackReset = patch.demo || patch.region || patch.composition || patch.plane
      || (patch.toolbar !== undefined && settings.demo === 'advancing');

    if (requiresPlaybackReset) {
      stop();
    }

    setSettings((previous) => {
      let defaults: Partial<Settings> = {};

      if (patch.demo) {
        defaults = getDemoDefaults(patch.demo);
      }

      return {
        ...previous,
        ...defaults,
        ...patch,
      };
    });
  }, [settings.demo, stop]);

  const handleNavigate = useCallback((nextPage: number) => {
    setPage(nextPage);
  }, []);

  const handleToggleBook = () => {
    stop();
    setVisible((previous) => !previous);
  };

  const playRef = useRef(play);

  useEffect(() => {
    playRef.current = play;
  }, [play]);

  useEffect(() => {
    if (settings.trigger === 'page' && page !== 3) {
      playRef.current();
    }
    // Only a committed page transition is a trigger, not a parameter update.
  }, [page, settings.trigger]);

  useEffect(() => {
    return session.runs.subscribe(() => {
      const lines: string[] = [];

      for (const { effect } of session.getSnapshot()) {
        const run = session.runs.read(effect.id);

        if (!run) {
          continue;
        }

        const line = `${effect.id} #${run.number} · ${run.status} ${run.milestones.join(', ')}`;

        if (!seenRef.current.has(line)) {
          seenRef.current.add(line);
          lines.push(line);
        }
      }

      if (lines.length) {
        setEvents((previous) => [...lines, ...previous].slice(0, 30));
      }
    });
  }, [session]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      queueMicrotask(() => {
        if (!mountedRef.current) {
          session.destroy();
        }
      });
    };
  }, [session]);

  useEffect(() => {
    window.playground = {
      session,
      settings,
      change,
      play,
      pause,
      stop,
      setVisible,
    };
  }, [
    session,
    settings,
    change,
    play,
    pause,
    stop,
  ]);

  const status = 'Локальные DOM-регионы · диапазон 1–2 и 4 · страница 3 выключает эффекты';
  const appStyle: CSSProperties = { width: settings.width, height: settings.height };
  const storyStyle: CSSProperties = {
    width: `${settings.storySize}%`,
    height: `${settings.storySize}%`,
  } as CSSProperties;

  let mode: 'reader' | 'editor' = 'editor';

  if (new URLSearchParams(location.search).get('mode') === 'reader') {
    mode = 'reader';
  }

  return (
    <AppModeContext value={mode}>
      <StoreProvider>
        <div className={styles.Lab}>
          <header className={styles.Header}>
            <div className={styles.Logo}>
              AB
            </div>

            <div>
              <h1>
                ActiveBook <span>Visual Lab</span>
              </h1>

              <p>
                Свет, движение и пространство истории
              </p>
            </div>

            <span className={styles.Badge}>
              EXPERIMENT / 01
            </span>
          </header>

          <main className={styles.Main}>
            <div className={styles.Workspace}>
              <div className={styles.WorkspaceBar}>
                <span>
                  РАБОЧАЯ ПОВЕРХНОСТЬ · {settings.width} × {settings.height}
                </span>

                <div>
                  <button type="button" onClick={() => change({ width: 1040, height: 690 })}>Desktop</button>
                  <button type="button" onClick={() => change({ width: 390, height: 740 })}>Mobile</button>

                  <button
                    type="button"
                    onClick={handleToggleBook}
                  >
                    Закрыть / открыть книгу
                  </button>
                </div>
              </div>

              <div className={styles.ScrollArea}>
                <div className={styles.Stage} style={appStyle} data-testid="application-stage">
                  {visible && (
                    <BookApplicationSurface>
                      <div className={styles.StorySize} style={storyStyle}>
                        <AppWrapper
                          initialPageId="page-1"
                          storyPages={[
                            1,
                            2,
                            3,
                            4,
                          ].map((pageCur) => ({
                            id: `page-${pageCur}`,
                            content: <PlaygroundPage page={pageCur} />,
                          }))}
                          withoutToolbar={!settings.toolbar}
                          config={config}
                          tableOfContents={[]}
                          visualEffects={session}
                          registrations={registrations}
                          definitions={definitions}
                        />
                      </div>
                    </BookApplicationSurface>
                  )}
                </div>
              </div>

              <div className={styles.Status} data-testid="surface-status">
                {status}
              </div>

              <Navigation onNavigate={handleNavigate} />

              <details className={styles.Events} open>
                <summary>
                  События сессии · {events.length}
                </summary>

                <ol data-testid="run-events">
                  {events.slice(0, 8).map((lineCur) => <li key={lineCur}>{lineCur}</li>)}
                </ol>
              </details>

              {error && (
                <p role="alert">
                  {error}
                </p>
              )}
            </div>

            <Controls
              settings={settings}
              onChange={change}
              onPlay={play}
              onPause={pause}
              onResume={resume}
              onStop={stop}
            />
          </main>
        </div>
      </StoreProvider>
    </AppModeContext>
  );
};

declare global {
  interface Window {
    playground: {
      session: ReturnType<typeof createVisualEffects>;
      settings: Settings;
      change: (patch: Partial<Settings>) => void;
      play: () => void;
      pause: () => void;
      stop: () => void;
      setVisible: (value: boolean) => void;
    };
  }
}
