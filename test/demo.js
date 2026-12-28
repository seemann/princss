// Checks the demo page: header, chapters and the frame around the examples. How
// princss itself looks is in princss.js. Needs a fresh `npm run build`.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { preview } from 'vite';
import { inEveryBrowser } from './browsers.js';

const server = await preview({ logLevel: 'warn' });
after(() => server.close());

inEveryBrowser('demo', { load: (page) => page.goto(server.resolvedUrls.local[0]), examples: '.demo-example-preview' }, (openPage) => {
  test('the text of chapters starts at the edge, in lines of at most 80 characters', async (t) => {
    const page = await openPage(t, { viewport: { width: 1280, height: 900 } });
    const texts = await page.evaluate(() => {
      const longest = (element) => {
        const range = document.createRange();
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const lines = [];
        let middle = -Infinity;
        while (walker.nextNode()) {
          for (let index = 0; index < walker.currentNode.length; index++) {
            range.setStart(walker.currentNode, index);
            range.setEnd(walker.currentNode, index + 1);
            const box = range.getClientRects()[0];
            if (!box) continue;
            // Code sits a little higher or lower than the text of its line.
            if (Math.abs((box.top + box.bottom) / 2 - middle) > 10) lines.push(0);
            middle = (box.top + box.bottom) / 2;
            lines[lines.length - 1]++;
          }
        }
        return Math.max(...lines);
      };
      return [...document.querySelectorAll('.demo-section > p, .demo-section > details > p')]
        .map((text) => ({ start: text.textContent.slice(0, 30), align: getComputedStyle(text).textAlign, longest: longest(text) }));
    });
    assert.ok(texts.length > 10);
    assert.deepEqual(texts.filter(({ align, longest }) => align !== 'start' || longest > 80), []);
  });

  test('everything on the demo page below the header shows its focus, too', async (t) => {
    const page = await openPage(t);
    const missing = await page.evaluate(() => [...document.querySelectorAll('body :is(a, button, summary, pre[tabindex])')]
      .filter((element) => element.checkVisibility() && !element.closest('.demo-example-preview, .demo-header'))
      .filter((element) => {
        element.focus({ focusVisible: true });
        const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(element);
        return outlineStyle !== 'solid' || outlineColor === 'rgba(0, 0, 0, 0)' || parseFloat(outlineWidth) < 1;
      })
      .map((element) => element.outerHTML.slice(0, 80)));
    assert.deepEqual(missing, []);
  });

  for (const width of [375, 1200]) {
    test(`a stroke of the pen shows the focus in the header, next to the clock and not on it, ${width}px wide`, async (t) => {
      const page = await openPage(t, { viewport: { width, height: 800 } });
      const strokes = () => page.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('i'));
        probe.style.color = 'var(--color-focus)';
        const focus = getComputedStyle(probe).color;
        probe.remove();
        return [...document.querySelectorAll('.demo-header :is(a, button, input:checked)')].filter((element) => element.checkVisibility()).map((element) => {
          element.focus({ focusVisible: true });
          const drawn = [element, element.parentElement, ...element.querySelectorAll('span')].filter((node) => {
            const { backgroundColor, content, display, maskImage, visibility } = getComputedStyle(node, '::after');
            // On small screens the texts are only there for screen readers.
            return getComputedStyle(node.parentElement).clipPath === 'none' && content !== 'none' && display !== 'none' && visibility === 'visible' && maskImage !== 'none' && backgroundColor === focus;
          });
          return [element.className || element.id, drawn.map((node) => node.className || node.textContent || node.title), parseFloat(getComputedStyle(drawn[0] ?? element, '::after').width)];
        });
      });
      const names = (list) => list.map(([name, drawn]) => [name, drawn.length]);
      const midnight = ['demo-midnight', width < 768 ? 1 : 2];
      const expected = [['demo-logo', 1], midnight, ...(width < 768 ? [] : [['demo-header-link', 1]]), ['theme-auto', 1]];
      const day = await strokes();
      assert.deepEqual(names(day), expected);
      // Longer than the 20px of the stroke that marks the choice.
      assert.ok(day.every(([, , length]) => length >= 30), JSON.stringify(day));
      // The clock is a button without the look of one, also with the focus.
      assert.equal(await page.locator('.demo-header .demo-midnight').evaluate((button) => {
        button.focus({ focusVisible: true });
        return getComputedStyle(button).boxShadow;
      }), 'none');
      await page.locator('.demo-header .demo-midnight').click();
      assert.deepEqual(names(await strokes()), expected);

      // It is drawn, unless the visitor wants less motion.
      const animation = () => page.locator('.demo-logo').evaluate((logo) => {
        logo.focus({ focusVisible: true });
        return getComputedStyle(logo, '::after').animationName;
      });
      assert.equal(await animation(), 'none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      assert.notEqual(await animation(), 'none');
    });
  }

  test('the midnight clocks look the same by day and by night, also under the pointer', async (t) => {
    const page = await openPage(t);
    const colors = () => page.locator('.demo-midnight .demo-icon').evaluateAll((clocks) => clocks.map((clock) => [getComputedStyle(clock).color, getComputedStyle(clock).getPropertyValue('--icon-paper')].join()));
    await page.emulateMedia({ colorScheme: 'light' });
    const byDay = await colors();
    assert.equal(new Set(byDay).size, 1);
    await page.emulateMedia({ colorScheme: 'dark' });
    assert.deepEqual(await colors(), byDay);
    await page.locator('.demo-book-note .demo-midnight').hover();
    assert.deepEqual(await colors(), byDay);
  });

  test('at midnight no drawing of princss is left in the examples', async (t) => {
    const page = await openPage(t);
    // Both buttons have the same clock.
    const hands = () => page.locator('.demo-midnight').evaluateAll((buttons) => buttons.map((button) => [...button.querySelectorAll('use')].map((use) => `${use.getAttribute('href')} ${getComputedStyle(use).rotate}`)));
    const [header, book] = await hands();
    assert.ok(header.some((hand) => hand.endsWith(' -30deg')), `five to twelve: ${header}`);
    assert.deepEqual(book, header);
    await page.locator('.demo-header .demo-midnight').click();
    const [headerAtMidnight, bookAtMidnight] = await hands();
    assert.ok(!headerAtMidnight.some((hand) => /-\d/.test(hand.split(' ')[1])), `twelve: ${headerAtMidnight}`);
    assert.deepEqual(bookAtMidnight, headerAtMidnight);
    const mark = await page.locator('#checkbox2').evaluate((box) => getComputedStyle(box, '::before').content);
    assert.match(mark, /^(none|normal)$/);
    // `all: revert` also drops attributes like `d` and `fill`.
    assert.ok(await page.locator('.demo-example-preview svg path').first().evaluate((path) => path.getBoundingClientRect().width > 0), 'drawings of the examples themselves stay');
    assert.deepEqual(await page.getByRole('button', { name: 'Back to the ball' }).count(), 2);
    assert.deepEqual(await page.getByRole('button', { name: 'Strike midnight' }).count(), 0);
    const [closed, summary] = await page.locator('.demo-example-preview details').first().evaluate((details) => {
      details.open = false;
      return [details, details.firstElementChild].map((element) => element.getBoundingClientRect().height);
    });
    assert.equal(closed, summary);
  });

  for (const width of [320, 375, 768, 1200]) {
    test(`nothing in the header moves at midnight or overlaps, ${width}px wide`, async (t) => {
      const page = await openPage(t, { viewport: { width, height: 800 } });
      const boxes = () => page.evaluate(() => [...document.querySelectorAll('.demo-logo, .demo-header .demo-midnight, .demo-header .demo-midnight > *, .demo-header-link, .demo-theme')]
        .map((element) => element.getBoundingClientRect())
        .filter(({ width }) => width > 0)
        .map(({ x, y, right, bottom }) => [x, y, right, bottom].map(Math.round)));
      const before = await boxes();
      await page.locator('.demo-header .demo-midnight').click();
      assert.deepEqual(await boxes(), before);

      const [logo, button, ...rest] = before;
      const theme = rest.at(-1);
      assert.ok(logo[2] <= button[0] && button[2] <= theme[0] && theme[2] <= width, `logo ${logo}, button ${button}, theme switch ${theme}`);
      const header = await page.locator('.demo-header').evaluate((element) => element.offsetHeight);
      assert.ok(before.every(([, y, , bottom]) => y >= 0 && bottom <= header), `sticks out: ${before.join(' | ')}`);
      const icons = await page.locator('.demo-theme .demo-icon').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().width));
      assert.ok(icons.every((size) => size > 20), `icons squeezed to ${icons}`);
      // On small screens the clock is one of the icons next to the theme switch.
      if (width < 768) {
        const clock = await page.locator('.demo-header .demo-midnight .demo-icon').evaluate((element) => element.getBoundingClientRect().width);
        assert.ok(Math.abs(clock - icons[0]) <= 1, `clock ${clock}, icons ${icons}`);
        assert.ok(theme[0] - button[2] <= 16, `button ${button}, theme switch ${theme}`);
      }
      // The pointer is still over the button.
      assert.equal(await page.locator('.demo-header .demo-clock-minute').evaluate((hand) => getComputedStyle(hand).rotate), '0deg');
      // The clock stands above the fold of the book.
      if (width >= 768) assert.ok(Math.abs((rest[1][0] + rest[1][2]) / 2 - await page.evaluate(() => document.documentElement.clientWidth / 2)) <= 1, `clock ${rest[1]}`);
    });
  }

  test('the line in the header is one piece and not part of the midnight button', async (t) => {
    const page = await openPage(t, { viewport: { width: 1200, height: 800 } });
    for (const state of ['day', 'midnight']) {
      const { left, right, middle, hit } = await page.evaluate(() => {
        const button = document.querySelector('.demo-header .demo-midnight');
        const texts = [...button.querySelectorAll('.demo-midnight-text > *')].filter((text) => getComputedStyle(text).visibility === 'visible').map((text) => {
          const range = document.createRange();
          range.selectNodeContents(text);
          return range.getBoundingClientRect();
        });
        const { top, bottom } = button.getBoundingClientRect();
        const y = (top + bottom) / 2;
        const hit = Array.from({ length: innerWidth }, (_, x) => x).filter((x) => button.contains(document.elementFromPoint(x, y)));
        return { left: texts[0].left, right: texts[1].right, middle: y, hit: [hit[0], hit.at(-1)] };
      });
      // The texts can be clicked with a little room around them, the line can't.
      assert.ok(left - hit[0] >= 4 && left - hit[0] <= 16, `${state}: button from ${hit[0]}, text from ${left}`);
      assert.ok(hit[1] - right >= 4 && hit[1] - right <= 16, `${state}: button to ${hit[1]}, text to ${right}`);

      // Columns of pixels through the line are all the same, right up to the texts.
      const column = async (x) => (await page.screenshot({ clip: { x: Math.round(x), y: 0, width: 1, height: Math.round(middle * 2) } })).toString('base64');
      const columns = await Promise.all([left - 150, left - 45, left - 20, right + 20, right + 45, right + 150].map(column));
      assert.deepEqual(columns, columns.map(() => columns[0]), state);
      assert.notEqual(columns[0], await column(left - 5), `${state}: no line`);
      await page.locator('.demo-header .demo-midnight').click();
      await page.mouse.move(600, 700);
    }
  });

  test('the page stays where it is when the controls in the header are used', async (t) => {
    const page = await openPage(t);
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
    await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' }));
    for (const scheme of ['Dark', 'Light', 'Auto']) {
      await page.locator(`.demo-theme label[title="${scheme}"]`).click();
      assert.equal(await scrollY(), 3000, scheme);
    }
    // With the keyboard, too.
    await page.keyboard.press('ArrowRight');
    assert.equal(await scrollY(), 3000, 'arrow key');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await scrollY(), 3000, 'tab');
  });

  test('the code of an example stands next to it, centered and never higher than 18rem', async (t) => {
    const page = await openPage(t, { viewport: { width: 1280, height: 900 } });
    const examples = await page.evaluate(() => [...document.querySelectorAll('.demo-example')].map((example) => {
      const code = example.querySelector('.demo-example-code');
      const [first, last, box] = [example.firstElementChild, example.querySelector('.demo-example-preview'), code].map((element) => element.getBoundingClientRect());
      return {
        name: code.ariaLabel,
        beside: box.left >= last.right,
        off: Math.abs((first.top + last.bottom) - (box.top + box.bottom)) / 2,
        height: box.height,
        // Only code that goes on below fades out there.
        fades: code.classList.contains('demo-example-code-long') === code.scrollHeight > code.clientHeight + 1,
      };
    }));
    assert.ok(examples.length > 10);
    assert.deepEqual(examples.filter(({ beside, off, height, fades }) => !beside || off > 1 || height > 288 || !fades), []);

    await page.setViewportSize({ width: 375, height: 800 });
    const below = await page.evaluate(() => [...document.querySelectorAll('.demo-example')]
      .every((example) => example.querySelector('.demo-example-code').getBoundingClientRect().top >= example.querySelector('.demo-example-preview').getBoundingClientRect().bottom));
    assert.ok(below, 'on a narrow screen the code follows below');
  });

  test('every example has a title', async (t) => {
    const page = await openPage(t);
    const untitled = await page.evaluate(() => [...document.querySelectorAll('.demo-example:not(:has(> h3))')].map((example) => example.closest('section').id));
    assert.deepEqual(untitled, []);
  });

  // axe doesn't check this.
  test('radios that belong together are in a group with a name', async (t) => {
    const page = await openPage(t);
    const nameless = await page.evaluate(() => [...document.querySelectorAll('[type="radio"]')]
      .filter((radio) => !radio.closest('fieldset')?.querySelector(':scope > legend')?.textContent.trim()).map((radio) => radio.id));
    assert.deepEqual(nameless, []);
  });

  test('names in the text of the demo are never broken, like `--color-button`', async (t) => {
    const page = await openPage(t);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const broken = await page.evaluate(() => [...document.querySelectorAll('.demo-section > p code, .demo-section > details > p code')]
        .filter((code) => code.getClientRects().length > 1).map((code) => code.textContent));
      assert.deepEqual(broken, [], `${width}px wide`);
    }
  });

  test('every picture and icon of the demo exists, the contents list every chapter', async (t) => {
    const page = await openPage(t);
    const { broken, chapters, contents } = await page.evaluate(async () => {
      const icons = new DOMParser().parseFromString(await (await fetch('./icons.svg')).text(), 'image/svg+xml');
      const images = [...document.images];
      for (const image of images) image.loading = 'eager';
      await Promise.allSettled(images.map((image) => image.decode()));
      return {
        broken: [
          ...images.filter((image) => !image.naturalWidth).map((image) => image.src),
          ...[...document.querySelectorAll('use')].map((use) => use.getAttribute('href')).filter((href) => !icons.getElementById(href.split('#')[1])),
        ],
        chapters: [...document.querySelectorAll('main > section')].map(({ id }) => `#${id}`),
        contents: [...document.querySelectorAll('.demo-nav a')].map((link) => link.getAttribute('href')),
      };
    });
    assert.deepEqual(broken, []);
    assert.deepEqual(contents, chapters);
  });
});
