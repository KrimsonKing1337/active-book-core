import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openDialogs } from './readerDialogsFixture.js';

const assertFocus = async (control) => {
  await control.filter({ visible: true }).waitFor();
  const element = await control.elementHandle();
  await control.page().waitForFunction((target) => document.activeElement === target, element);
};

const accessibleNames = async (cdp) => {
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');

  return nodes.filter((node) => !node.ignored).map((node) => node.name?.value);
};

test('reader panels leave the tab order while closing and restore their opener', async (context) => {
  const { page } = await openDialogs(context);
  const cdp = await page.context().newCDPSession(page);
  const toolbar = page.locator('#Toolbar');
  const menuButton = toolbar.getByRole('button', { name: 'Настройки', exact: true });
  const bookmarksButton = toolbar.getByRole('button', { name: 'Закладки', exact: true });
  const slider = page.getByRole('slider', { name: 'Общая громкость' });
  await bookmarksButton.focus();

  for (const name of [
    'Предыдущая страница',
    'Перейти к странице. Страница 1 из 2',
    'Следующая страница',
    'Уменьшить размер текста',
    'Увеличить размер текста',
    'Настройки',
  ]) {
    await page.keyboard.press('Tab');
    await assertFocus(toolbar.getByRole('button', { name, exact: true }));
  }

  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => Boolean(document.activeElement.closest('[data-book-window-open="false"]'))),
    false,
  );
  assert(!(await accessibleNames(cdp)).includes('Общая громкость'));

  await menuButton.focus();
  await page.keyboard.press('Enter');
  const options = page.getByRole('region', { name: 'Настройки' });
  await assertFocus(options);
  assert.equal(await menuButton.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Tab');
  await assertFocus(slider);

  const volume = Number(await slider.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowLeft');
  assert.equal(Number(await slider.getAttribute('aria-valuenow')), volume - 1);
  await page.keyboard.press('Escape');
  await assertFocus(menuButton);
  assert(!(await accessibleNames(cdp)).includes('Общая громкость'));
  assert.equal(await menuButton.getAttribute('aria-expanded'), 'false');
  await page.locator('#reader-settings [role="slider"]').first().evaluate((element) => element.focus());
  await assertFocus(menuButton);

  await page.keyboard.press('Shift+Tab');
  await assertFocus(toolbar.getByRole('button', { name: 'Увеличить размер текста' }));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await options.getByRole('button', { name: 'Оглавление' }).press('Enter');
  const contents = page.getByRole('region', { name: 'Оглавление' });
  await assertFocus(contents);
  assert(!(await accessibleNames(cdp)).includes('Общая громкость'));
  await page.keyboard.press('Escape');
  await assertFocus(page.locator('#narrative'));
  assert.equal(await page.locator('#table-of-contents').getAttribute('inert'), '');
});

test('bookmarks and the page-number form work with Enter, Escape, Tab and Shift+Tab', async (context) => {
  const { page } = await openDialogs(context, { page: { reducedMotion: 'reduce' } });
  const bookmarks = page.getByRole('button', { name: 'Закладки', exact: true });
  await bookmarks.focus();
  await page.keyboard.press('Space');
  const panel = page.getByRole('region', { name: 'Закладки' });
  await assertFocus(panel);
  const add = panel.getByRole('button', { name: 'Добавить' });
  await page.keyboard.press('Tab');
  await assertFocus(add);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Tab');
  await assertFocus(panel.getByRole('button', { name: 'Удалить закладку страницы 1' }));
  await page.keyboard.press('Enter');
  await assertFocus(add);
  await page.keyboard.press('Escape');
  await assertFocus(bookmarks);

  const pageNumber = page.getByRole('button', { name: /^Перейти к странице/ });
  await pageNumber.focus();
  await page.keyboard.press('Enter');
  const input = page.getByRole('spinbutton', { name: 'Номер страницы' });
  await assertFocus(input);
  await page.keyboard.press('Escape');
  await assertFocus(pageNumber);
  await page.keyboard.press('Enter');
  await input.fill('2');
  await page.keyboard.press('Tab');
  await assertFocus(page.getByRole('button', { name: 'Перейти', exact: true }));
  await page.keyboard.press('Enter');
  await page.getByTestId('second-page').waitFor();
  await page.waitForFunction(() => {
    return document.activeElement.matches('#narrative, [aria-label^="Перейти к странице."]');
  });
  assert.match(await pageNumber.getAttribute('aria-label'), /Страница 2 из 2/);
});
