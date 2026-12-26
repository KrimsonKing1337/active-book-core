import assert from 'node:assert/strict';
import { test } from 'node:test';

import { near, openBrowserFixture } from '../browserFixture.js';

const boxes = (page) => page.evaluate(() => {
  const viewport = document.querySelector('[data-testid="viewport"]').getBoundingClientRect();
  const outline = document.querySelector('[data-visual-selection]').getBoundingClientRect();

  return {
    viewport: {
      x: viewport.x,
      y: viewport.y,
      width: viewport.width,
      height: viewport.height,
    },
    outline: {
      x: outline.x,
      y: outline.y,
      width: outline.width,
      height: outline.height,
    },
  };
});

const assertAligned = async (page) => {
  const { viewport, outline } = await boxes(page);

  for (const axis of [
    'x',
    'y',
    'width',
    'height',
  ]) {
    near(outline[axis], { expected: viewport[axis], label: axis });
  }
};

const openOutline = async (context, search = '') => {
  const { browser, origin } = await openBrowserFixture(context);
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const windowErrors = [];
  await page.exposeFunction('recordOutlineError', (message) => windowErrors.push(message));
  await page.addInitScript(() => {
    window.addEventListener('error', (event) => void window.recordOutlineError(event.message));
  });
  context.after(async () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(windowErrors, []);
    await page.close();
  });
  await page.goto(`${origin}/tests/selectionOutline/?${search}`);
  await page.locator('[data-visual-selection]').waitFor();

  return page;
};

test('clipping follows narrative viewport height even if selected content and root do not resize', async (context) => {
  const page = await openOutline(context);
  await assertAligned(page);
  await page.getByRole('button', { name: 'Resize narrative viewport' }).click();
  await page.waitForFunction(() => document.querySelector('[data-testid="viewport"]').clientHeight === 140);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await assertAligned(page);
});

test('preview resize, real scroll and selected region changes retain the visible outline', async (context) => {
  const page = await openOutline(context);
  await page.getByRole('button', { name: 'Resize preview' }).click();
  await page.waitForFunction(() => {
    return document.querySelector('[data-visual-selection]').getBoundingClientRect().width < 400;
  });
  await assertAligned(page);
  await page.getByTestId('viewport').hover();
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => document.querySelector('[data-testid="viewport"]').scrollTop > 0);
  await assertAligned(page);
  await page.getByRole('button', { name: 'Select viewport' }).click();
  await assertAligned(page);
});

test('an initially scaled embed uses local CSS coordinates rather than applying scale twice', async (context) => {
  const page = await openOutline(context, 'scale=0.75');
  await assertAligned(page);
});

test('new selection snapshots refresh position and radius without a size change', async (context) => {
  const page = await openOutline(context);
  await page.getByRole('button', { name: 'Move region without resizing' }).click();
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await assertAligned(page);
  assert.equal(await page.locator('[data-visual-selection]').evaluate((element) => {
    return getComputedStyle(element).borderRadius;
  }), '20px');
});

const readEdges = () => {
  const edges = (selector) => {
    const element = document.querySelector(selector);
    if (!element) {
      return null;
    }

    const {
      left,
      top,
      right,
      bottom,
    } = element.getBoundingClientRect();

    return [
      left,
      top,
      right,
      bottom,
    ];
  };

  return {
    selection: edges('[data-visual-selection]'),
    viewport: edges('[data-testid="viewport"]'),
  };
};

const assertMatchingEdges = async (page, tolerance = 0) => {
  const { selection, viewport } = await page.evaluate(readEdges);
  assert(selection, 'selection outline is mounted');
  const sides = [
    'left',
    'top',
    'right',
    'bottom',
  ];

  for (const [index, side] of sides.entries()) {
    const delta = Math.abs(selection[index] - viewport[index]);
    assert(delta <= tolerance, `${side}: ${selection[index]} != ${viewport[index]} (delta ${delta})`);
  }
};

test('integer and fractional border boxes match all four unscaled edges', async (context) => {
  const page = await openOutline(context);
  const root = page.locator('[data-book-application]');
  const viewport = page.getByTestId('viewport');

  await assertMatchingEdges(page);
  await root.evaluate((element) => {
    Object.assign(element.style, {
      boxSizing: 'content-box',
      width: '600.171875px',
      height: '500.375px',
      padding: '7.25px 3.5px',
      border: '3px solid transparent',
    });
  });
  await viewport.evaluate((element) => {
    element.style.height = '260.171875px';
    element.style.top = '40.375px';
  });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await assertMatchingEdges(page);

  await root.evaluate((element) => {
    element.style.borderWidth = '8px';
    element.style.height = '480.75px';
    element.style.width = '414.625px';
  });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await assertMatchingEdges(page);
});

test('fractional edges stay aligned after ancestor scaling, hiding and remount', async (context) => {
  const page = await openOutline(context, 'width=600.171875&height=500.375');
  const root = page.locator('[data-book-application]');
  const outline = page.locator('[data-visual-selection]');

  await assertMatchingEdges(page);
  await page.locator('#root').evaluate((element) => {
    element.style.transformOrigin = 'top left';
    element.style.transform = 'scale(0.75, 1.25)';
  });
  await assertMatchingEdges(page);

  await root.evaluate((element) => {
    element.style.boxSizing = 'border-box';
    element.style.padding = '5.25px';
    element.style.border = '2px solid transparent';
    element.style.display = 'none';
  });
  await outline.waitFor({ state: 'detached' });
  await root.evaluate((element) => {
    element.style.display = '';
  });
  await outline.waitFor();
  await assertMatchingEdges(page);

  await page.getByRole('button', { name: 'Toggle selection' }).click();
  await outline.waitFor({ state: 'detached' });
  await page.locator('#root').evaluate((element) => {
    element.style.transform = 'scale(0.85, 1.1)';
  });
  await page.getByRole('button', { name: 'Toggle selection' }).click();
  await outline.waitFor();

  // The far edge adds two independently quantized layout lengths (inset and size).
  // Allow two Chromium layout units after scaling, plus one float32 ULP below 2048 CSS px.
  const layoutTolerance = 2 * 1.1 / 64;
  const rectangleTolerance = 2 ** -13;

  await assertMatchingEdges(page, layoutTolerance + rectangleTolerance);
});
