import type {
  EffectAutoPlay,
  VisualEffectInstance,
  VisualPlayback,
} from '@active-book/types';

import { createVisualPlaybackLifecycle } from '../playback';
import { createVisualControllers } from '../utils/controllers';

const effect = (id: string, autoPlay: EffectAutoPlay = 'never'): VisualEffectInstance => ({
  id,
  autoPlay,
  definitionId: 'custom',
  params: {},
  placement: { region: 'story' },
  depth: { plane: 'background' },
});

const fixture = (editor = false) => {
  let visit = 1;
  let revealed = false;
  const controllers = createVisualControllers({
    remove: (id) => lifecycle.forget(id),
    beforeCommand: (id) => lifecycle.cancel(id),
  });
  const lifecycle = createVisualPlaybackLifecycle(controllers.readPlayback);

  const navigate = (visitId: number) => {
    visit = visitId;
    revealed = false;
    lifecycle.prepare(visitId);
  };

  const present = (effects: VisualEffectInstance[]) => {
    revealed = true;
    const visitId = visit;
    const canStart = () => revealed && visit === visitId;

    lifecycle.present({
      visitId,
      effects,
      editor,
      canStart,
    });
  };

  const attach = (id: string, initial: VisualPlayback | null = null) => {
    let handle = initial;
    const detach = controllers.attach({
      id,
      readPlayback: () => handle,
      expectsPlayback: true,
    });

    return {
      detach,
      update: (next: VisualPlayback) => {
        handle = next;
        lifecycle.start(id);
      },
    };
  };

  return {
    controllers,
    lifecycle,
    navigate,
    present,
    attach,
  };
};

const playback = () => ({
  play: jest.fn(),
  pause: jest.fn(),
  stop: jest.fn(),
});

test('starts all three modes at presentation and retains range intent through active and aborted visits', () => {
  const {
    attach,
    navigate,
    present,
    controllers,
  } = fixture();
  const range = playback();
  const page = playback();
  const manual = playback();
  const effects = [
    effect('range', 'onRangeEnter'),
    effect('page', 'onPageEnter'),
    effect('manual'),
  ];
  attach('range', range);
  attach('page', page);
  attach('manual', manual);

  navigate(1);
  expect(range.play).not.toHaveBeenCalled();
  expect(page.stop).not.toHaveBeenCalled();
  present(effects);
  expect(range.play).toHaveBeenCalledTimes(1);
  expect(page.play).toHaveBeenCalledTimes(1);
  expect(page.stop).toHaveBeenCalledTimes(1);
  expect(page.stop.mock.invocationCallOrder[0]).toBeLessThan(page.play.mock.invocationCallOrder[0]);
  expect(manual.play).not.toHaveBeenCalled();

  controllers.get('range')?.playback?.pause();
  navigate(2);
  navigate(3);
  expect(page.play).toHaveBeenCalledTimes(1);
  present(effects);
  present(effects);
  expect(range.play).toHaveBeenCalledTimes(1);
  expect(range.pause).toHaveBeenCalledTimes(1);
  expect(page.play).toHaveBeenCalledTimes(2);

  navigate(4);
  present([]);
  navigate(5);
  present(effects);
  expect(range.play).toHaveBeenCalledTimes(2);
  expect(page.play).toHaveBeenCalledTimes(3);
});

test.each(['pause', 'stop'] as const)('manual %s during preparation cancels a late ref for that visit', (command) => {
  const {
    attach,
    navigate,
    present,
    controllers,
  } = fixture();
  const attached = attach('late');
  const late = playback();
  const effects = [effect('late', 'onPageEnter')];
  navigate(1);
  controllers.get('late')?.playback?.[command]();
  present(effects);
  attached.update(late);
  expect(late.play).not.toHaveBeenCalled();
  navigate(2);
  present(effects);
  expect(late.play).toHaveBeenCalledTimes(1);
});

test('accepts a late ref only in the current presented visit', () => {
  const {
    attach,
    navigate,
    present,
  } = fixture();
  const late = playback();
  const attached = attach('late');
  navigate(1);
  present([effect('late', 'onPageEnter')]);
  navigate(2);
  attached.update(late);
  expect(late.play).not.toHaveBeenCalled();
  expect(late.stop).not.toHaveBeenCalled();
  present([effect('late', 'onPageEnter')]);
  expect(late.play).toHaveBeenCalledTimes(1);
  expect(late.stop).toHaveBeenCalledTimes(1);
});

test('editor ignores authored modes and previews built-in video independently', () => {
  const { attach, present } = fixture(true);
  const custom = playback();
  const video = playback();
  attach('custom', custom);
  attach('video', video);
  present([
    effect('custom', 'onPageEnter'),
    {
      ...effect('video'),
      definitionId: 'builtin.background',
      params: { kind: 'video' },
    },
  ]);
  expect(custom.play).not.toHaveBeenCalled();
  expect(video.play).toHaveBeenCalledTimes(1);
});

test('late rejection and a stale handle cannot affect the replacement', async () => {
  const {
    attach,
    navigate,
    present,
    controllers,
    lifecycle,
  } = fixture();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const old = playback();
  const fresh = playback();
  let reject = (_error: Error) => {};
  old.play.mockReturnValue(new Promise<void>((_resolve, error) => {
    reject = error;
  }));
  const { detach } = attach('effect', old);
  const stale = controllers.get('effect')?.playback;
  present([effect('effect', 'onPageEnter')]);
  detach();
  attach('effect', fresh);
  navigate(2);
  present([effect('effect', 'onPageEnter')]);

  stale?.stop();
  reject(new Error('Old render request'));
  await Promise.resolve();
  expect(warn).not.toHaveBeenCalled();
  expect(fresh.stop).toHaveBeenCalledTimes(1);
  expect(fresh.play).toHaveBeenCalledTimes(1);
  lifecycle.clear();
  warn.mockRestore();
});
