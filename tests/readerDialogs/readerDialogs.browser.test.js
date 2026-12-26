import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  openDialogs,
  travel,
  waitPosition,
} from './readerDialogsFixture.js';

const prefsKey = 'active-book:dialog-preferences';

test('one formatted phrase flows with the paragraph and activates once per gesture', async (context) => {
  const { page } = await openDialogs(context, { page: { viewport: { width: 360, height: 740 } } });
  const paragraph = page.getByTestId('interactive-paragraph');
  const label = 'Длинная фраза с несколькими стилями текста и завершающим словом';
  const phrase = paragraph.getByRole('button', { name: label, exact: true });
  const link = paragraph.getByRole('link', { name: 'Обычная ссылка', exact: true });
  const count = page.getByTestId('phrase-activations');

  assert.equal(await paragraph.textContent(), `До: ${label}. Обычная ссылка`);
  assert.equal(await phrase.locator('strong').textContent(), 'Длинная фраза');
  assert.equal(await phrase.locator('em').textContent(), 'несколькими стилями');
  assert.equal(await link.evaluate((node) => node.tagName), 'A');

  const linePositions = await phrase.evaluate((node) => {
    const prefix = node.previousElementSibling.getBoundingClientRect();
    const fragments = Array.from(node.getClientRects());

    return {
      startsOnPrefixLine: Math.abs(prefix.top - fragments[0].top) < 1,
      occupiedLines: new Set(fragments.map(({ top }) => top)).size,
    };
  });
  assert.equal(linePositions.startsOnPrefixLine, true);
  assert.ok(linePositions.occupiedLines > 1);

  await page.getByRole('button', { name: 'Фоновая кнопка' }).focus();
  await page.keyboard.press('Tab');
  assert.equal(await phrase.evaluate((node) => node === document.activeElement), true);
  assert.equal(await phrase.evaluate((node) => getComputedStyle(node).outlineStyle), 'solid');
  await page.keyboard.press('Tab');
  assert.equal(await link.evaluate((node) => node === document.activeElement), true);

  await phrase.locator('strong').click();
  assert.equal(await phrase.evaluate((node) => node === document.activeElement), true);
  assert.equal(await count.textContent(), '1');

  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await count.textContent(), '2');

  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  assert.equal(await count.textContent(), '2');
  await page.keyboard.up('Space');
  assert.equal(await count.textContent(), '3');

  await page.keyboard.down('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Space');
  assert.equal(await count.textContent(), '3');
  await phrase.focus();
  await page.keyboard.up('Space');
  assert.equal(await count.textContent(), '3');
  assert.equal(await page.evaluate(() => window.readDialogState().main.pageId), 'page-a');

  await page.locator('#narrative').focus();
  await page.keyboard.press('ArrowRight');
  await page.getByTestId('second-page').waitFor();
});

test('interactive text opens dialogs with keyboard and click and restores focus and History', async (context) => {
  const { page } = await openDialogs(context);
  const initialLength = await page.evaluate(() => history.length);
  assert.equal(await page.locator('video').count(), 0, 'inactive dialog media is not mounted');
  const cases = [
    { title: 'Видео A', key: 'Enter' },
    { title: 'Комментарий автора', key: 'Space' },
    { title: 'Секрет' },
  ];

  for (const { title, key } of cases) {
    const trigger = page.getByRole('button', { name: title, exact: true });
    assert.equal(await trigger.getAttribute('aria-haspopup'), 'dialog');

    if (key) {
      await trigger.press(key);
    } else {
      await trigger.dispatchEvent('click');
    }

    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await dialog.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 1);
    await page.keyboard.press('Tab');
    assert.ok(await dialog.evaluate((node) => node.contains(document.activeElement)));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.waitForFunction((element) => document.activeElement === element, await trigger.elementHandle());
    await waitPosition(page, 'base');
  }
  assert.equal(await page.evaluate(() => history.length), initialLength + 1);
  await page.getByRole('button', { name: 'Видео A', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await travel(page, -1);
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await travel(page, 1);
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.evaluate(() => window.readDialogState().windows.activeWindow), null);
});

test('replacement pauses/reset video A, plays B and never returns focus into the retired dialog', async (context) => {
  const { page } = await openDialogs(context);
  await page.getByRole('button', { name: 'Видео A', exact: true }).click();
  const first = page.getByRole('dialog', { name: 'Видео A', exact: true });
  const oldVideo = await first.locator('video').elementHandle();
  assert.ok(oldVideo);
  await page.waitForFunction((video) => !video.paused && video.currentTime > 0.2, oldVideo);
  const length = await page.evaluate(() => history.length);
  await first.getByRole('button', { name: 'Заменить на видео B' }).click();
  const second = page.getByRole('dialog', { name: 'Видео B', exact: true });
  await second.waitFor();
  assert.equal(await page.getByRole('dialog').count(), 1);
  assert.ok(await oldVideo.evaluate((video) => video.paused && video.currentTime === 0));
  await page.waitForFunction(() => {
    const video = document.querySelector('[role="dialog"] video');

    return video && !video.paused && video.currentTime > 0.2;
  });
  await page.waitForFunction(() => document.querySelector('[role="dialog"]').contains(document.activeElement));
  assert.equal(await page.evaluate(() => history.length), length);
  const currentVideo = await second.locator('video').elementHandle();
  await page.keyboard.press('Escape');
  await second.waitFor({ state: 'detached' });
  assert.ok(await currentVideo.evaluate((video) => video.paused && video.currentTime === 0));
  await page.waitForFunction(() => document.activeElement === document.querySelector('#story-viewport'));
  await waitPosition(page, 'base');
  await page.getByRole('button', { name: 'Видео A', exact: true }).click();
  await page.waitForFunction(() => {
    const video = document.querySelector('[role="dialog"] video');

    return video && !video.paused && video.currentTime < 1;
  });
});

test('hidden trigger, real owner unmount and page navigation use viewport fallback', async (context) => {
  const { page } = await openDialogs(context);
  await page.getByRole('button', { name: 'Видео A', exact: true }).click();
  await page.getByRole('button', { name: 'Скрыть исходный триггер' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement === document.querySelector('#story-viewport'));
  await waitPosition(page, 'base');
  await page.reload();
  await page.getByRole('button', { name: 'Видео A', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить владельца окна' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.waitForFunction(() => window.readDialogState().windows.activeWindow === null);
  await page.waitForFunction(() => document.activeElement === document.querySelector('#story-viewport'));
  await waitPosition(page, 'base');
  await page.reload();
  await page.getByRole('button', { name: 'Видео A', exact: true }).click();
  await page.getByRole('button', { name: 'Перейти со страницы окна' }).click();
  await page.getByTestId('second-page').waitFor();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await waitPosition(page, 'base');
  assert.equal(await page.evaluate(() => window.readDialogState().windows.activeWindow), null);
});

test(
  'mobile media controls share reader preferences; preview writes neither preferences nor History',
  async (context) => {
    const { page, origin } = await openDialogs(
      context,
      { page: { viewport: { width: 390, height: 740 }, hasTouch: true } },
    );
    await page.getByRole('button', { name: 'Видео A', exact: true }).click();
    await page.getByRole('button', { name: 'Развернуть окно', exact: true }).tap();
    await page.getByRole('button', { name: 'Заполнить область', exact: true }).tap();
    await page.keyboard.press('Escape');
    await waitPosition(page, 'base');
    await page.getByRole('button', { name: 'Секрет', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Секрет', exact: true });
    assert.equal(await dialog.getAttribute('data-fullscreen'), 'true');
    assert.equal(await dialog.getAttribute('data-object-fit'), 'cover');
    assert.equal(await dialog.locator('img').evaluate((image) => getComputedStyle(image).objectFit), 'cover');
    const saved = await page.evaluate((key) => localStorage.getItem(key), prefsKey);
    await page.goto(`${origin}/tests/readerDialogs/?mode=editor`);
    const length = await page.evaluate(() => history.length);
    await page.getByRole('button', { name: 'Видео A', exact: true }).click();
    assert.equal(await page.getByRole('dialog').count(), 0, 'preview does not claim reader ownership');
    assert.equal(await page.evaluate(() => history.length), length);
    await page.setViewportSize({ width: 1100, height: 850 });
    await page.goto(`${origin}/tests/storyDialog/?mode=editor`);
    await page.getByRole('button', { name: 'Открыть окно', exact: true }).click();
    await page.getByRole('button', { name: 'Развернуть окно', exact: true }).click();
    await page.getByRole('button', { name: 'Заполнить область', exact: true }).click();
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), prefsKey), saved);
  },
);
