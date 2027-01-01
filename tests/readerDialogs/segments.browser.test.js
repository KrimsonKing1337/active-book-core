import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openDialogs } from './readerDialogsFixture.js';

test('a visit owns selection and preserves keyboard, touch and nested controls', async (context) => {
  const { page } = await openDialogs(context, {
    search: 'segments=true',
    page: { hasTouch: true },
  });

  const a = page.getByRole('button', { name: 'Сегмент A' });
  const b = page.getByRole('button', { name: 'Сегмент B' });
  const player = page.getByLabel('Видео сегмента');
  const narrative = page.locator('#narrative');

  await b.and(page.locator('[aria-pressed="true"]')).waitFor();
  assert.equal(await a.getAttribute('aria-pressed'), 'false');

  await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
  await player.press('Space');
  await page.waitForFunction(() => !document.querySelector('video').paused);
  await player.click();
  assert.equal(await a.getAttribute('aria-pressed'), 'false');
  assert.equal(await b.getAttribute('aria-pressed'), 'true');

  await page.getByText('Текст первого сегмента').tap();
  assert.equal(await a.getAttribute('aria-pressed'), 'true');
  assert.equal(await a.evaluate((node) => node === document.activeElement), true);
  assert.equal(await page.getByText('Текст второго сегмента').isVisible(), true);

  await b.press('Space');
  assert.equal(await b.getAttribute('aria-pressed'), 'true');

  const phrase = page.getByRole('button', { name: 'Вложенная фраза' });

  await phrase.press('Enter');
  assert.equal(await a.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByTestId('phrase-clicks').textContent(), '0');
  await page.keyboard.press('Space');
  assert.equal(await page.getByTestId('phrase-clicks').textContent(), '1');

  await narrative.evaluate((element) => {
    const popover = document.createElement('div');

    popover.popover = 'auto';
    popover.textContent = 'Открытый компонент';
    element.append(popover);
    popover.showPopover();
  });
  const popover = narrative.locator('[popover]');

  await popover.waitFor();
  await page.keyboard.press('Escape');
  await popover.waitFor({ state: 'hidden' });
  assert.equal(await phrase.evaluate((node) => node === document.activeElement), true);

  await page.locator('#story-viewport').evaluate((node) => node.requestFullscreen());
  await phrase.focus();
  await phrase.evaluate((node) => node.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  })));
  assert.equal(await phrase.evaluate((node) => node === document.activeElement), true);
  await page.evaluate(() => document.exitFullscreen());

  await page.keyboard.press('Escape');
  assert.equal(await narrative.evaluate((node) => node === document.activeElement), true);
  assert.equal(await a.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('ArrowRight');
  await page.getByTestId('second-page').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Сегмент A' }).count(), 0);

  await page.keyboard.press('ArrowLeft');
  await b.and(page.locator('[aria-pressed="true"]')).waitFor();
  assert.equal(await a.getAttribute('aria-pressed'), 'false');
});
