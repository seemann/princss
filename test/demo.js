// Checks the built demo in Chrome, Firefox and WebKit (the engine of Safari).
// Uses the installed Chrome; the other two come from Playwright, see README.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';
import { preview } from 'vite';

const axeSource = await readFile(fileURLToPath(import.meta.resolve('axe-core/axe.min.js')), 'utf8');
const server = await preview({ logLevel: 'warn' });
after(() => server.close());

const browsers = {
  Chrome: () => chromium.launch({ channel: 'chrome' }),
  Firefox: () => firefox.launch(),
  WebKit: () => webkit.launch(),
};

describe('demo', { concurrency: true }, () => {
  for (const [name, launch] of Object.entries(browsers)) {
    describe(name, () => {
      let browser;
      before(async () => { browser = await launch(); });
      after(() => browser?.close());

      const openDemo = async (options) => {
        const page = await browser.newPage(options);
        await page.goto(server.resolvedUrls.local[0]);
        // The checks skip hidden content, so open the code blocks and the other details.
        await page.evaluate(() => document.querySelectorAll('details').forEach((details) => { details.open = true; }));
        return page;
      };

      for (const colorScheme of ['light', 'dark']) {
        test(`axe finds nothing in ${colorScheme} mode`, async () => {
          const page = await openDemo({ colorScheme });
          await page.evaluate(axeSource);

          const check = async () => {
            const { violations } = await page.evaluate(() => axe.run());
            assert.deepEqual(violations.flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => `${id}, ${target}: ${failureSummary}`)), []);
          };

          await check();
          await page.click('[command="show-modal"]');
          await page.waitForSelector('dialog[open]');
          await check();
        });
      }

      test('the page fits a 375px wide screen', async () => {
        const page = await openDemo({ viewport: { width: 375, height: 800 } });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
      });

      test('`hidden` hides every element, `until-found` is left to the browser', async () => {
        const page = await openDemo();
        const wrong = await page.evaluate(() => [...document.querySelectorAll('.demo-example-preview *')].flatMap((element) => {
          const display = () => getComputedStyle(element).display;
          if (display() === 'none') return [];

          element.setAttribute('hidden', 'until-found');
          const untilFound = display();
          // `hidden` also wins over the page's own styles.
          element.style.display = 'block';
          element.setAttribute('hidden', '');
          const hidden = display();
          element.removeAttribute('hidden');
          element.style.display = '';

          return hidden === 'none' && untilFound !== 'none' ? [] : [`${element.outerHTML.slice(0, 80)}: hidden ${hidden}, until-found ${untilFound}`];
        }));
        assert.deepEqual(wrong, []);
      });

      test('popovers and dialogs with a `display` of their own stay hidden until opened', async () => {
        const page = await openDemo();
        const displays = await page.evaluate(() => {
          document.body.insertAdjacentHTML('beforeend', '<menu popover></menu><dialog class="grid"></dialog>');
          const [menu, dialog] = [document.querySelector('menu[popover]'), document.querySelector('dialog.grid')];
          const display = () => [menu, dialog].map((element) => getComputedStyle(element).display);
          const closed = display();
          // In this order, because opening a dialog closes popovers.
          dialog.show();
          menu.showPopover();
          return { closed, open: display() };
        });
        assert.deepEqual(displays, { closed: ['none', 'none'], open: ['flex', 'grid'] });
      });

      test('the text of a checkbox label flows as one, with links and bold words in it', async () => {
        const page = await openDemo({ viewport: { width: 375, height: 800 } });
        // In a column of its own, the link would start on the first line and
        // the bold words, too. In flowing text they come one line later.
        const [link, bold] = await page.locator('label:has(#checkbox1) :is(a, strong)').evaluateAll((elements) => elements.map((element) => element.getClientRects()[0].top));
        assert.ok(bold > link, `link at ${link}, bold words at ${bold}`);
      });

      test('images keep their aspect ratio, also with only a `height`', async () => {
        const page = await openDemo({ viewport: { width: 375, height: 800 } });
        const sizes = await page.evaluate(async () => {
          const src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='300'/>";
          document.body.insertAdjacentHTML('beforeend', `<div id="images" style="inline-size: 300px"><img src="${src}" height="40"><img src="${src}" width="600" height="300"></div>`);
          const images = [...document.querySelectorAll('#images img')];
          await Promise.all(images.map((image) => image.decode()));
          return images.map((image) => [image.offsetWidth, image.offsetHeight]);
        });
        assert.deepEqual(sizes, [[80, 40], [300, 150]]);
      });

      test('checkboxes and radios are centered on the text next to them', async () => {
        const page = await openDemo();
        const offsets = await page.locator('.demo-example-preview label > :is([type="checkbox"], [type="radio"])').evaluateAll((inputs) => inputs.map((input) => {
          // Stands on the baseline and is as high as a capital letter.
          input.insertAdjacentHTML('afterend', '<span style="block-size: 1cap; display: inline-block"></span>');
          const [box, letter] = [input, input.nextSibling].map((element) => element.getBoundingClientRect());
          return Math.abs((box.top + box.bottom - letter.top - letter.bottom) / 2);
        }));
        assert.equal(offsets.length, 6);
        assert.ok(offsets.every((offset) => offset <= 0.5), `off by ${offsets}px`);
      });

      test('a click shows the focus ring on fields, but not on buttons', async () => {
        const page = await openDemo();
        const outline = async (selector) => {
          const element = page.locator(`.demo-example-preview ${selector}`).first();
          await element.click();
          return element.evaluate((node) => getComputedStyle(node).outlineStyle);
        };

        for (const field of ['[type="text"]', '[type="date"]', 'textarea', 'select']) {
          assert.equal(await outline(field), 'solid', field);
          await page.keyboard.press('Escape');
        }
        assert.equal(await outline('button[type="button"]'), 'none');
      });

      test('submit buttons are filled and `--color-button` colors a single button', async () => {
        const page = await openDemo({ colorScheme: 'light' });
        const style = (selector) => page.locator(`#button .demo-example-preview ${selector}`).evaluate((node) => {
          const { backgroundColor, color } = getComputedStyle(node);
          return { backgroundColor, color };
        });
        const [bg, primary, white, red] = ['rgb(255, 242, 246)', 'rgb(191, 64, 106)', 'rgb(255, 255, 255)', 'rgb(179, 38, 30)'];

        assert.deepEqual(await style('button:not([style], :disabled)'), { backgroundColor: bg, color: primary });
        assert.deepEqual(await style('[type="submit"]'), { backgroundColor: primary, color: white });
        assert.deepEqual(await style('button[style]'), { backgroundColor: bg, color: red });
        await page.hover('#button button[style]');
        assert.deepEqual(await style('button[style]'), { backgroundColor: red, color: white });

        // Pressed, a button goes back to its normal look.
        await page.mouse.down();
        assert.deepEqual(await style('button[style]'), { backgroundColor: bg, color: red });
        await page.mouse.up();
      });

      test('the arrow of selects is not a background image', async () => {
        const page = await openDemo();
        const images = await page.locator('select').evaluateAll((selects) => selects.map((select) => getComputedStyle(select).backgroundImage));
        assert.deepEqual(images.filter((image) => image !== 'none'), []);
      });

      test('the examples show every element, class and input type princss styles', async () => {
        const page = await openDemo();
        const missing = await page.evaluate(() => {
          const selectors = [];
          const collect = (rules) => {
            for (const rule of rules) {
              if (rule.selectorText) selectors.push(rule.selectorText);
              if (rule.cssRules) collect(rule.cssRules);
            }
          };
          for (const sheet of document.styleSheets) {
            for (const rule of sheet.cssRules) {
              if (rule instanceof CSSLayerBlockRule) collect(rule.cssRules);
            }
          }
          const names = selectors.flatMap((selector) => selector
            .replace(/\[[^\]]*\]|::?[\w-]+/g, '')
            .match(/\.?[a-z][\w-]*/g) ?? []);
          // Types inside `:not()` are left out on purpose. It can be nested once.
          const types = selectors.flatMap((selector) => selector
            .replace(/:not\([^()]*\)/g, '')
            .replace(/:not\([^()]*\)/g, '')
            .match(/\[type=[^\]]*\]/g) ?? []);
          // These hold the page, so no example can contain them.
          const page = ['html', 'body', '.layout'];
          return [...new Set([...names, ...types])]
            .filter((name) => !document.querySelector(page.includes(name) ? name : `.demo-example-preview ${name}`));
        });
        assert.deepEqual(missing, []);
      });
    });
  }
});
