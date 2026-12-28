// Opens a page in Chrome, Firefox and WebKit (the engine of Safari). Uses the
// installed Chrome; the other two come from Playwright, see README.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';

const axeSource = await readFile(fileURLToPath(import.meta.resolve('axe-core/axe.min.js')), 'utf8');

const browsers = {
  Chrome: () => chromium.launch({ channel: 'chrome' }),
  Firefox: () => firefox.launch(),
  WebKit: () => webkit.launch(),
};

// Pages per browser. More at once make Firefox so slow that tests run into the
// timeout.
const concurrency = 8;

// `load` fills a new page, `examples` selects what holds the examples in it, and
// `tests` defines the tests. The checks at the end apply to every page.
export function inEveryBrowser(suite, { load, examples }, tests) {
  describe(suite, { concurrency: true }, () => {
    for (const [name, launch] of Object.entries(browsers)) {
      describe(name, { concurrency }, () => {
        let browser;
        before(async () => { browser = await launch(); });
        after(() => browser?.close());

        const openPage = async (t, options) => {
          const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
          t.after(() => page.close());
          // Pages left open fill the memory of CI until tests run into the timeout.
          assert.ok(browser.contexts().length <= concurrency, 'a test left its page open');
          await load(page);
          // A color as the pixel it paints, and its luminance as WCAG defines it.
          await page.evaluate(() => {
            window.rgba = (color) => {
              const context = document.createElement('canvas').getContext('2d');
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return [...context.getImageData(0, 0, 1, 1).data];
            };
            window.luminance = (color) => {
              const [red, green, blue] = rgba(color).map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
              return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
            };
          });
          // The checks skip hidden content, so open the details.
          await page.evaluate(() => document.querySelectorAll('details').forEach((details) => { details.open = true; }));
          return page;
        };

        tests(openPage);

        for (const colorScheme of ['light', 'dark']) {
          test(`axe finds nothing in ${colorScheme} mode`, async (t) => {
            const page = await openPage(t, { colorScheme });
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

        test('the page fits a 375px wide screen', async (t) => {
          const page = await openPage(t, { viewport: { width: 375, height: 800 } });
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
        });

        test('the examples show every element, class and input type princss styles', async (t) => {
          const page = await openPage(t);
          const missing = await page.evaluate((examples) => {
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
              .filter((name) => !document.querySelector(page.includes(name) ? name : `${examples} ${name}`));
          }, examples);
          assert.deepEqual(missing, []);
        });
      });
    }
  });
}
