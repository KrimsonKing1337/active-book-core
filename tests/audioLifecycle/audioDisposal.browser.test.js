import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openAudio } from './audioLifecycleFixture.js';

test('short real loop releases every Howl after its lifetime, preserving the existing unload fade', async (context) => {
  const page = await openAudio(context);
  await page.evaluate(() => window.audioLifecycle.create({
    id: 'loop',
    src: '/tests/audioLifecycle/short.wav',
    relativeVolume: 150,
    loop: true,
    fadeOutWhenUnload: true,
  }));
  await page.waitForFunction(() => window.audioLifecycle.get('loop').state() === 'loaded');
  await page.evaluate(() => window.audioLifecycle.get('loop').play());
  await page.waitForFunction(() => window.audioLifecycle.events.includes('play:loop'));
  await page.evaluate(async () => {
    const { cleanup } = window.audioLifecycle;
    await Promise.all([cleanup('loop'), cleanup('loop')]);
    await window.audioLifecycle.get('loop').play();
    await cleanup();
  });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.audioLifecycle.resourceCount()), 0);
  assert.equal(await page.evaluate(() => window.audioLifecycle.get('loop').state()), 'unloaded');
  const events = await page.evaluate(() => window.audioLifecycle.events);
  assert.equal(events.filter((event) => event === 'play:loop').length, 1);
  assert.equal(events.filter((event) => event === 'unload:loop').length, 1);
});

test('explicit cleanup lets a short real loop finish only its current iteration', async (context) => {
  const page = await openAudio(context);
  await page.evaluate(() => window.audioLifecycle.create({
    id: 'finite',
    src: '/tests/audioLifecycle/short.wav',
    relativeVolume: 200,
    loop: true,
  }));
  await page.waitForFunction(() => window.audioLifecycle.get('finite').state() === 'loaded');
  const atUnload = await page.evaluate(async () => {
    const fixture = window.audioLifecycle;
    const audio = fixture.get('finite');
    const howl = audio.howlInst;
    const { until } = await import('/tests/audioLifecycle/fadeFixture.js');
    howl.once('end', () => fixture.events.push('end:finite'));

    const finished = await new Promise((resolve, reject) => {
      howl.once('play', (voice) => {
        if (!howl.playing(voice)) {
          reject(new Error('The finite voice must be playing when cleanup starts'));

          return;
        }

        // Observe transport state when unload happens, independently of end callback delivery.
        let wasFinished = false;
        const unload = howl.unload.bind(howl);

        howl.unload = () => {
          wasFinished = !howl.playing(voice) || howl.seek(voice) >= howl.duration(voice);

          return unload();
        };

        fixture.cleanup('finite', { waitTillTheEnd: true }).then(() => resolve(wasFinished), reject);
      });
      void audio.play();
    });
    await until(() => fixture.events.includes('end:finite'));
    await fixture.cleanup();

    return finished;
  });
  assert.equal(atUnload, true, 'cleanup left the voice playing before the end of its iteration');
  const events = await page.evaluate(() => window.audioLifecycle.events);
  assert.equal(events.filter((event) => event === 'play:finite').length, 1);
  assert.equal(events.filter((event) => event === 'end:finite').length, 1);
  assert.equal(events.filter((event) => event === 'unload:finite').length, 1);
  assert.equal(await page.evaluate(() => window.audioLifecycle.resourceCount()), 0);
});

test('failed amplified audio has no output node and unloads without starting a voice', async (context) => {
  const page = await openAudio(context);
  const result = await page.evaluate(async () => {
    const fixture = window.audioLifecycle;
    const audio = fixture.create({
      id: 'failed',
      src: '/tests/audioLifecycle/unsupported.activebook',
      relativeVolume: 200,
    });
    const outcome = await new Promise((resolve) => audio.observeLoad(resolve));
    await audio.play(true);
    const output = Reflect.get(Reflect.get(audio, 'gain'), 'output');
    await audio.unload();
    await fixture.cleanup();

    return {
      outcome,
      hasOutput: Boolean(output),
      events: fixture.events,
      resources: fixture.resourceCount(),
    };
  });

  assert.equal(result.outcome, 'failed');
  assert.equal(result.hasOutput, false);
  assert.deepEqual(result.events, ['unload:failed', 'unload:audio']);
  assert.equal(result.resources, 0);
});
