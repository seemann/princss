// Checks the built demo with axe in light and dark mode, once as a page and
// once with the dialog open, and that it fits a narrow screen. Uses the
// installed Chrome, see decisions.md.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const axeSource = await readFile(fileURLToPath(import.meta.resolve('axe-core/axe.min.js')), 'utf8');
const server = await preview({ logLevel: 'warn' });
let browser;

try {
  browser = await chromium.launch({ channel: 'chrome' });

  const openDemo = async (options) => {
    const page = await browser.newPage(options);
    await page.goto(server.resolvedUrls.local[0]);
    // The checks skip hidden content, so open the code blocks and the other details.
    await page.evaluate(() => document.querySelectorAll('details').forEach((details) => { details.open = true; }));
    return page;
  };

  for (const colorScheme of ['light', 'dark']) {
    const page = await openDemo({ colorScheme });
    await page.evaluate(axeSource);

    const check = async (state) => {
      const { violations, passes } = await page.evaluate(() => axe.run());
      console.log(`${colorScheme}, ${state}: ${passes.length} rules passed, ${violations.length} failed`);

      for (const { id, help, nodes } of violations) {
        process.exitCode = 1;
        console.error(`  ${id}: ${help}`);
        for (const { target, failureSummary } of nodes) {
          console.error(`    ${target}\n      ${failureSummary.replaceAll('\n', '\n      ')}`);
        }
      }
    };

    await check('page');
    await page.click('[command="show-modal"]');
    await page.waitForSelector('dialog[open]');
    await check('dialog');
  }

  const screenWidth = 375;
  const phone = await openDemo({ viewport: { width: screenWidth, height: 800 } });
  const pageWidth = await phone.evaluate(() => document.documentElement.scrollWidth);
  console.log(`${screenWidth}px screen: page is ${pageWidth}px wide`);
  if (pageWidth > screenWidth) {
    process.exitCode = 1;
    console.error('  Something sticks out of the page and makes it scroll sideways.');
  }
} finally {
  await browser?.close();
  await server.close();
}
