import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBrowserFixture } from '../browserFixture.js';

const open = async (context, editor = false) => {
  const { origin, browser } = await openBrowserFixture(context);
  const page = await browser.newPage();
  const messages = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') {
      messages.push(message.text());
    }
  });
  let search = '';

  if (editor) {
    search = '?editor';
  }

  await page.goto(`${origin}/tests/visualPlayback/${search}`);
  await page.waitForFunction(() => window.visualPlayback?.main().visit?.pageId === 'first');

  return { page, messages };
};

const presented = (page, pageId) => page.waitForFunction((id) => {
  const visit = window.visualPlayback.main().visit;

  return visit?.pageId === id && visit.presentedAt !== null;
}, pageId);

const command = (page, { id, action }) => page.evaluate(({ id, action }) => {
  return window.visualPlayback.visualEffects.getController(id)?.playback?.[action]();
}, { id, action });

const calls = (page) => page.evaluate(() => window.visualPlayback.calls);
const navigate = (page, number) => page.evaluate((n) => window.visualPlayback.navigate(n), number);
const revealFirst = async (page) => {
  await page.evaluate(() => window.visualPlayback.releaseFirst());
  await presented(page, 'first');
};

test('revealed visits drive visual playback, including a late ref and a cancelled preparation', async (context) => {
  const { page, messages } = await open(context);
  assert.deepEqual(await calls(page), []);
  await revealFirst(page);
  await page.waitForFunction(() => window.visualPlayback.calls.length === 3);
  assert.deepEqual((await calls(page)).filter((entry) => !entry.startsWith('late')), [
    'range:play',
    'page:stop',
    'page:play',
  ]);

  await command(page, { id: 'late', action: 'pause' });
  await page.evaluate(() => window.visualPlayback.releaseLate());
  await page.locator('[data-custom="late"]').waitFor({ state: 'attached' });
  assert(!(await calls(page)).includes('late:play'));

  assert(messages.some((message) => message.includes('invalid') && message.includes('play, pause and stop')));
  await command(page, { id: 'invalid', action: 'play' });
  const old = await page.locator('[data-custom="range"]').elementHandle();
  await navigate(page, 2);
  await page.waitForFunction(() => window.visualPlayback.main().visit?.pageId === 'blocked');
  assert.equal(await page.evaluate(() => window.visualPlayback.main().visit.presentedAt), null);
  assert(await old.evaluate((element) => element.isConnected));
  assert.equal((await calls(page)).filter((entry) => entry === 'page:play').length, 1);

  await command(page, { id: 'range', action: 'pause' });
  await navigate(page, 5);
  await presented(page, 'last');
  await page.waitForFunction(() => window.visualPlayback.calls.filter((entry) => entry === 'page:play').length === 2);
  assert.equal((await calls(page)).filter((entry) => entry === 'range:play').length, 1);
  assert(!(await calls(page)).includes('manual:play'));

  await navigate(page, 4);
  await presented(page, 'outside');
  await page.locator('[data-custom="range"]').waitFor({ state: 'detached' });
  await navigate(page, 3);
  await presented(page, 'third');
  await page.waitForFunction(() => window.visualPlayback.calls.filter((entry) => entry === 'range:play').length === 2);
});

test('background video stays visible at rest and supports pause, reset, replay and disposal', async (context) => {
  const { page } = await open(context);
  await revealFirst(page);
  const video = page.locator('video[data-id="movie"]');
  await page.waitForFunction(() => document.querySelector('video[data-id="movie"]')?.readyState >= 2);
  assert(await video.isVisible());
  assert.deepEqual(await video.evaluate((el) => [el.paused, el.currentTime]), [true, 0]);

  await command(page, { id: 'movie', action: 'play' });
  await page.waitForFunction(() => document.querySelector('video[data-id="movie"]').currentTime > 0);
  await command(page, { id: 'movie', action: 'pause' });
  const paused = await video.evaluate((el) => [el.paused, el.currentTime]);
  assert.equal(paused[0], true);
  assert(paused[1] > 0);
  await command(page, { id: 'movie', action: 'play' });
  await command(page, { id: 'movie', action: 'stop' });
  assert.deepEqual(await video.evaluate((el) => [el.paused, el.currentTime]), [true, 0]);
  await command(page, { id: 'movie', action: 'play' });
  await page.waitForFunction(() => document.querySelector('video[data-id="movie"]').ended);
  await command(page, { id: 'movie', action: 'play' });
  assert.equal(await video.evaluate((el) => el.paused), false);
  const old = await video.elementHandle();
  await navigate(page, 4);
  await presented(page, 'outside');
  await page.waitForFunction((el) => !el.isConnected && !el.hasAttribute('src'), old);
});

test('frame presets reset their color and animation, and both scrolling sides pause together', async (context) => {
  const { page } = await open(context);
  await revealFirst(page);

  for (const [id, nextColor] of [['police', 'blue'], ['caramel', '#FF7F00']]) {
    const animation = page.locator(`[data-effect-id="${id}"] [data-frame-animation]`);
    assert.equal(await animation.evaluate((el) => el.getAnimations().length), 0);
    await command(page, { id, action: 'play' });
    await page.waitForFunction(({ id, nextColor }) => {
      const el = document.querySelector(`[data-effect-id="${id}"] [data-frame-animation]`);

      return el?.style.getPropertyValue('--frame-shadow-color') === nextColor;
    }, { id, nextColor });
    await command(page, { id, action: 'stop' });
    assert.deepEqual(await animation.evaluate((el) => [
      el.getAnimations().length,
      el.style.getPropertyValue('--frame-shadow-color'),
    ]), [0, '']);
    await command(page, { id, action: 'play' });
    assert.equal(await animation.evaluate((el) => el.getAnimations().length), 1);
    await page.waitForFunction((id) => {
      return document.querySelector(
        `[data-effect-id="${id}"] [data-frame-animation]`,
      )?.getAnimations()[0]?.playState === 'finished';
    }, id);
    await command(page, { id, action: 'play' });
    assert.equal(await animation.evaluate((el) => el.getAnimations()[0]?.playState), 'running');
  }

  const scroll = page.locator('[data-effect-id="scroll"]');
  await command(page, { id: 'scroll', action: 'play' });
  await command(page, { id: 'scroll', action: 'pause' });
  const states = () => scroll.evaluate((el) => el.getAnimations({ subtree: true })
    .map((animation) => animation.playState));
  assert.deepEqual(await states(), ['paused', 'paused']);
  await command(page, { id: 'scroll', action: 'stop' });
  assert.deepEqual(await states(), []);
});

test(
  'editor canvas previews built-in media and animation while author autoplay waits for the reader',
  async (context) => {
    const { page } = await open(context, true);
    await revealFirst(page);
    await page.waitForFunction(() => document.querySelector('video[data-id="movie"]')?.currentTime > 0);
    assert.deepEqual(await calls(page), []);
    const police = page.locator('[data-effect-id="police"] [data-frame-animation]');
    assert.equal(await police.evaluate((el) => el.getAnimations().length), 1);
    await command(page, { id: 'manual', action: 'play' });
    assert.deepEqual(await calls(page), ['manual:play']);
  },
);
