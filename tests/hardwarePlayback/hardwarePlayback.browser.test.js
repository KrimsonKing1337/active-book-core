import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openBrowserFixture } from '../browserFixture.js';

const open = async (context, mode = '') => {
  const { browser, origin } = await openBrowserFixture(context);
  const page = await browser.newPage();
  await page.goto(`${origin}/tests/hardwarePlayback/${mode}`);
  await page.waitForFunction(() => window.hardwarePlayback?.visit()?.pageId === 'first');

  return page;
};

const command = (page, action) => page.evaluate((name) => window.hardwarePlayback[name](), action);
const navigate = (page, position) => page.evaluate((next) => window.hardwarePlayback.navigate(next), position);
const writes = (page) => page.evaluate(() => window.hardwarePlayback.writes);
const waitWrite = (page, write) => page.waitForFunction(
  (value) => window.hardwarePlayback.writes.includes(value),
  write,
);

const visit = (page, { name, revealed }) => page.waitForFunction(({ name, revealed }) => {
  const visit = window.hardwarePlayback.visit();

  return visit?.pageId === name && (visit.presentedAt !== null) === revealed;
}, { name, revealed });

const torchFeedback = '[data-effect-id^="flashlight-frame-"] [style*="box-shadow"]';
const motorFeedback = '[data-effect-id^="vibration-preview-"] [style*="box-shadow"]';
const feedback = (page, selector = torchFeedback) => page.locator(selector).first();

test('actual reveals retain torch feedback across scope and settings cancel pending camera writes', async (context) => {
  const page = await open(context);
  await visit(page, { name: 'first', revealed: false });
  assert.deepEqual((await writes(page)).filter((write) => !write.endsWith(':0') && !write.endsWith(':false')), []);
  await command(page, 'releaseFirst');
  await visit(page, { name: 'first', revealed: true });
  await waitWrite(page, 'camera:request');
  await waitWrite(page, 'motor:100');
  await feedback(page).waitFor({ state: 'attached' });
  assert(!(await writes(page)).includes('torch:true'));

  await navigate(page, 2);
  await visit(page, { name: 'second', revealed: false });
  assert.equal((await writes(page)).filter((write) => write === 'motor:100').length, 1);
  await command(page, 'releaseSecond');
  await visit(page, { name: 'second', revealed: true });
  await page.waitForFunction(() => window.hardwarePlayback.writes.filter((write) => write === 'motor:100')
    .length === 2);
  assert.equal((await writes(page)).filter((write) => write === 'camera:request').length, 1);
  await feedback(page).waitFor({ state: 'attached' });

  await command(page, 'disableDevices');
  await command(page, 'grantCamera');
  await command(page, 'enableDevices');
  await feedback(page).waitFor({ state: 'attached' });
  assert(!(await writes(page)).includes('torch:true'));
  await navigate(page, 3);
  await visit(page, { name: 'outside', revealed: true });
  await feedback(page).waitFor({ state: 'detached' });
  await navigate(page, 1);
  await visit(page, { name: 'first', revealed: true });
  await waitWrite(page, 'torch:true');
  const beforeDisable = (await writes(page)).length;
  await command(page, 'disableDevices');
  await page.waitForFunction(
    (start) => window.hardwarePlayback.writes.slice(start).includes('torch:false'),
    beforeDisable,
  );
  assert.equal((await writes(page)).filter((write) => write === 'torch:true').length, 1);
  await feedback(page).waitFor({ state: 'attached' });
});

test(
  'editor mode suppresses author autoplay and previews both devices with their physical settings off',
  async (context) => {
    const page = await open(context, '?editor');
    await command(page, 'disableDevices');
    await command(page, 'releaseFirst');
    await visit(page, { name: 'first', revealed: true });
    assert.equal(await feedback(page).count(), 0);
    assert(!(await writes(page)).includes('camera:request'));
    assert(!(await writes(page)).includes('motor:100'));

    await page.getByRole('button', { name: 'Test torch' }).click();
    await feedback(page).waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Stop torch' }).click();
    await feedback(page).waitFor({ state: 'detached' });

    await page.getByRole('button', { name: 'Test motor' }).click();
    await feedback(page, motorFeedback).waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Stop motor' }).click();
    await feedback(page, motorFeedback).waitFor({ state: 'detached' });
    assert(!(await writes(page)).includes('camera:request'));
    assert(!(await writes(page)).includes('motor:800'));
  },
);
