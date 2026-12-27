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

// Pages per browser. More at once make Firefox so slow that tests run into the
// timeout.
const concurrency = 8;

describe('demo', { concurrency: true }, () => {
  for (const [name, launch] of Object.entries(browsers)) {
    describe(name, { concurrency }, () => {
      let browser;
      before(async () => { browser = await launch(); });
      after(() => browser?.close());

      const openDemo = async (t, options) => {
        const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
        t.after(() => page.close());
        // Pages left open fill the memory of CI until tests run into the timeout.
        // Twice as many as tests, because some tests open a page per width.
        assert.ok(browser.contexts().length <= 2 * concurrency, 'a test left its page open');
        await page.goto(server.resolvedUrls.local[0]);
        // The checks skip hidden content, so open the details.
        await page.evaluate(() => document.querySelectorAll('details').forEach((details) => { details.open = true; }));
        return page;
      };

      for (const colorScheme of ['light', 'dark']) {
        test(`axe finds nothing in ${colorScheme} mode`, async (t) => {
          const page = await openDemo(t, { colorScheme });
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
        const page = await openDemo(t, { viewport: { width: 375, height: 800 } });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
      });

      test('`hidden` hides every element, `until-found` is left to the browser', async (t) => {
        const page = await openDemo(t);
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

      test('popovers and dialogs with a `display` of their own stay hidden until opened', async (t) => {
        const page = await openDemo(t);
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

      test('images keep their aspect ratio, also with only a `height`', async (t) => {
        const page = await openDemo(t, { viewport: { width: 375, height: 800 } });
        const sizes = await page.evaluate(async () => {
          const src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='300'/>";
          document.body.insertAdjacentHTML('beforeend', `<div id="images" style="inline-size: 300px"><img src="${src}" height="40"><img src="${src}" width="600" height="300"></div>`);
          const images = [...document.querySelectorAll('#images img')];
          await Promise.all(images.map((image) => image.decode()));
          return images.map((image) => [image.offsetWidth, image.offsetHeight]);
        });
        assert.deepEqual(sizes, [[80, 40], [300, 150]]);
      });

      test('a click shows the focus ring on fields, but not on buttons', async (t) => {
        const page = await openDemo(t);
        const outline = async (selector) => {
          const element = page.locator(`.demo-example-preview ${selector}`).first();
          await element.click();
          // The ring sits outside, the fine line of buttons and fields inside.
          return element.evaluate((node) => parseFloat(getComputedStyle(node).outlineOffset) > 0);
        };

        for (const field of ['[type="text"]', '[type="date"]', 'textarea', 'select']) {
          assert.equal(await outline(field), true, field);
          await page.keyboard.press('Escape');
        }
        assert.equal(await outline('button[type="button"]'), false);
      });

      test('a button takes its text and tint from `--color-button`, submit, hover and pressing fill it', async (t) => {
        const page = await openDemo(t, { colorScheme: 'light' });
        const style = (selector) => page.locator(`#button .demo-example-preview ${selector}`).evaluate((node) => {
          const { backgroundColor, color } = getComputedStyle(node);
          return { backgroundColor, color };
        });
        // Mixed colors compute to a different notation in each browser, so let the browser resolve them.
        const color = (name) => page.evaluate((property) => {
          const probe = document.body.appendChild(document.createElement('i'));
          probe.style.color = `var(${property})`;
          const value = getComputedStyle(probe).color;
          probe.remove();
          return value;
        }, name);
        const [secondary, onSecondary] = await Promise.all(['--color-secondary', '--color-on-secondary'].map(color));
        const red = 'rgb(179, 38, 30)';

        const plain = await style('button:not([style], :disabled)');
        const remove = await style('button[style]');
        assert.equal(plain.color, secondary);
        assert.equal(remove.color, red);
        // Each has a tint of its own color, not of the page.
        assert.notEqual(remove.backgroundColor, plain.backgroundColor);
        assert.deepEqual(await style('[type="submit"]'), { backgroundColor: secondary, color: onSecondary });
        await page.hover('#button button[style]');
        assert.deepEqual(await style('button[style]'), { backgroundColor: red, color: onSecondary });

        // Pressed, buttons keep the colors of hover and only sink in.
        for (const selector of ['button[style]', 'button:not([style], :disabled)', '[type="submit"]', '[type="reset"]']) {
          const button = page.locator(`#button .demo-example-preview ${selector}`).first();
          const look = () => button.evaluate((node) => {
            const { backgroundColor, borderColor, boxShadow, color } = getComputedStyle(node);
            return { colors: [backgroundColor, borderColor, color], sunken: boxShadow.includes('inset') };
          });
          await button.hover();
          const hovered = await look();
          await page.mouse.down();
          const pressed = await look();
          // Released next to the button, so nothing is submitted.
          await page.mouse.move(0, 0);
          await page.mouse.up();
          assert.deepEqual(pressed, { colors: hovered.colors, sunken: true }, selector);
          assert.equal(hovered.sunken, false, selector);
        }

        // One property on the page changes the whole family.
        await page.addStyleTag({ content: ':root { --color-button: rgb(30, 80, 160); }' });
        assert.equal((await style('button:not([style], :disabled)')).color, 'rgb(30, 80, 160)');
        assert.equal((await style('[type="submit"]')).backgroundColor, 'rgb(30, 80, 160)');
      });

      for (const colorScheme of ['light', 'dark']) {
        test(`buttons are tinted and raised, fields are plain and pressed in, in ${colorScheme} mode`, async (t) => {
          const page = await openDemo(t, { colorScheme });
          const looks = await page.evaluate(() => {
            const preview = document.querySelector('.demo-example-preview');
            preview.innerHTML = `<button>x</button><input type="button" value="x"><input type="reset"><a class="button" href="#">x</a>
              <input><input type="search"><input type="date"><textarea></textarea><select multiple></select><select><option>x</option></select>`;
            const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
            const rgb = (color) => {
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return [...context.getImageData(0, 0, 1, 1).data];
            };
            const surface = rgb(getComputedStyle(preview.querySelector('textarea')).backgroundColor);
            return [...preview.children].map((element) => {
              const { backgroundColor, boxShadow, outlineStyle } = getComputedStyle(element);
              return {
                name: element.type || element.localName,
                // Black and white differ by 765.
                tint: rgb(backgroundColor).reduce((sum, value, index) => sum + Math.abs(value - surface[index]), 0),
                pressed: /^[^,]*(\([^)]*\))?[^,]*inset$/.test(boxShadow),
                line: outlineStyle === 'solid',
              };
            });
          });
          const [buttons, fields, [dropdown]] = [looks.slice(0, 4), looks.slice(4, 9), looks.slice(9)];
          assert.deepEqual(buttons.filter(({ name, tint, pressed, line }) => tint < (name === 'reset' ? 30 : 60) || pressed || !line), []);
          assert.deepEqual(fields.filter(({ tint, pressed, line }) => tint || !pressed || line), []);
          // A dropdown is white like a field, but lies on the paper like a button.
          assert.deepEqual([dropdown.tint, dropdown.pressed, dropdown.line], [0, false, true]);
        });
      }

      test('mixed colors follow the base colors of the page', async (t) => {
        const page = await openDemo(t, { colorScheme: 'light' });
        const styles = () => page.evaluate(() => {
          const style = (selector) => getComputedStyle(document.querySelector(`.demo-example-preview ${selector}`));
          return [style('[type="text"]').backgroundColor, style('[type="text"]').borderTopColor, style('td').borderBottomColor, style('figcaption').color, style('[type="submit"]').backgroundColor, style('button:not([style], :disabled)').backgroundColor];
        });
        const before = await styles();
        await page.addStyleTag({ content: ':root { --color-bg: #EEF; --color-text: #114; --color-primary: #22F; --color-secondary: #226; }' });
        const after = await styles();
        assert.deepEqual(after.filter((color, index) => color === before[index]), []);
      });

      test('headings and code keep the text on a grid of `--space` / 4', async (t) => {
        const page = await openDemo(t);
        for (const space of ['1rem', '1.25rem']) {
          await page.addStyleTag({ content: `:root { --space: ${space}; }` });
          const off = await page.evaluate(() => {
            const step = parseFloat(getComputedStyle(document.documentElement).fontSize) * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space')) / 4;
            const headings = [...document.querySelectorAll('.demo-example-preview :is(h1, h2, h3, h4, h5, h6, legend, p, li, dt, dd, figcaption, address, blockquote)')]
              .map((element) => [element.localName, parseFloat(getComputedStyle(element).lineHeight) / step])
              .filter(([, lines]) => Math.abs(lines - Math.round(lines)) > 0.02);
            const p = document.querySelector('.demo-example-preview').appendChild(document.createElement('p'));
            p.textContent = 'x';
            const { height } = p.getBoundingClientRect();
            p.innerHTML = 'x <code>x</code> <kbd>x</kbd> <small>x</small> <sup>x</sup>';
            const mixed = p.getBoundingClientRect().height;
            p.remove();
            return Math.abs(mixed - height) > 0.5 ? [...headings, ['code line', mixed]] : headings;
          });
          assert.deepEqual(off, [], `--space: ${space}`);
        }
      });

      test('the last element in a fieldset or table cell adds no space of its own', async (t) => {
        const page = await openDemo(t);
        const rest = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<fieldset><p>x</p></fieldset><table><tr><td><p>x</p></td></tr></table>';
          return [...preview.querySelectorAll('p')].map((p) => getComputedStyle(p).marginBlockEnd);
        });
        assert.deepEqual(rest, ['0px', '0px']);
      });

      test('a button in a table cell has the same space above and below', async (t) => {
        const page = await openDemo(t);
        const off = await page.evaluate(() => {
          const button = document.querySelector('.demo-example-preview td > button');
          const [inner, outer] = [button, button.parentElement].map((element) => element.getBoundingClientRect());
          return Math.abs((inner.top - outer.top) - (outer.bottom - inner.bottom));
        });
        assert.ok(off <= 1, `${off}px off center`);
      });

      test('text uses two weights, normal and 600', async (t) => {
        const page = await openDemo(t);
        const weights = await page.evaluate(() => [...new Set([...document.querySelectorAll('.demo-example-preview :is(h1, h2, h3, h4, h5, h6, p, legend, label, caption, th, td, dt, summary, button, input, select)')]
          .map((element) => getComputedStyle(element).fontWeight))].sort());
        assert.deepEqual(weights, ['400', '600']);
      });

      test('buttons in a `menu` are as far apart as `--space` / 2', async (t) => {
        const page = await openDemo(t);
        const gap = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<menu><li><button>A</button></li><li><button>B</button></li></menu>';
          const [a, b] = [...preview.querySelectorAll('button')].map((button) => button.getBoundingClientRect());
          return Math.round((b.left - a.right) * 100) / 100;
        });
        assert.equal(gap, 8);
      });

      test('`--space` on a part of the page changes all spacing there', async (t) => {
        const page = await openDemo(t);
        const same = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<h2>x</h2><p>x</p><label>x</label><button>x</button><input><ul><li>x</li></ul><table><tr><td>x</td><td>x</td></tr></table><hr><p>x</p>';
          const properties = { h2: 'marginBlockEnd', p: 'marginBlockEnd', label: 'marginBlockEnd', button: 'paddingBlockStart', input: 'paddingBlockStart', ul: 'paddingInlineStart', td: 'paddingBlockStart', hr: 'marginBlockStart' };
          const read = () => Object.entries(properties).map(([element, property]) => [element, parseFloat(getComputedStyle(preview.querySelector(element))[property])]);
          const before = read();
          preview.style.setProperty('--space', '2rem');
          const after = read();
          return before.filter(([, value], index) => !(after[index][1] > value));
        });
        assert.deepEqual(same, []);
      });

      test('headings and quotes use `--font-heading`, text `--font-body`, controls and tables `--font-interface`', async (t) => {
        const page = await openDemo(t);
        const fonts = await page.evaluate(() => {
          document.documentElement.style.cssText = '--font-heading: HeadingFont; --font-body: BodyFont; --font-interface: InterfaceFont';
          const read = (selector) => [...new Set([...document.querySelectorAll(selector)].map((element) => getComputedStyle(element).fontFamily))];
          return [
            read('.demo-example-preview :is(h1, h2, h3, h4, h5, h6, legend, blockquote, summary, caption)'),
            read('.demo-example-preview :is(p:not(blockquote *), li, dt, dd, address, figcaption)'),
            read('.demo-example-preview :is(label, button, .button, input, select, textarea, progress, meter, td, th)'),
          ];
        });
        assert.deepEqual(fonts, [['HeadingFont'], ['BodyFont'], ['InterfaceFont']]);
      });

      test('the title of a table is as big as text', async (t) => {
        const page = await openDemo(t);
        const [caption, text] = await page.evaluate(() => ['caption', 'p']
          .map((selector) => getComputedStyle(document.querySelector(`.demo-example-preview ${selector}`)).fontSize));
        assert.equal(caption, text);
      });

      test('headings follow `--font-body` until they get a font of their own', async (t) => {
        const page = await openDemo(t);
        await page.addStyleTag({ content: ':root { --font-body: BodyFont; }' });
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.demo-example-preview h2')).fontFamily), 'BodyFont');
      });

      test('`--font-serif` is the font of text and headings, `--font-sans` the one of controls and tables', async (t) => {
        const page = await openDemo(t);
        await page.addStyleTag({ content: ':root { --font-serif: SerifFont; --font-sans: SansFont; }' });
        const fonts = await page.evaluate(() => ['p', 'h2', 'button', 'label', 'td']
          .map((selector) => getComputedStyle(document.querySelector(`.demo-example-preview ${selector}`)).fontFamily));
        assert.deepEqual(fonts, ['SerifFont', 'SerifFont', 'SansFont', 'SansFont', 'SansFont']);
      });

      test('text is larger than controls, no heading is smaller than text', async (t) => {
        const page = await openDemo(t);
        const [text, control, ...headings] = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<p>x</p><button>x</button><h6>x</h6><h5>x</h5><h4>x</h4><h3>x</h3><h2>x</h2><h1>x</h1>';
          return [...preview.children].map((element) => parseFloat(getComputedStyle(element).fontSize));
        });
        assert.deepEqual([text, control], [18, 16]);
        assert.ok(headings.every((size, index) => size >= (headings[index - 1] ?? text)), headings.join(' '));
      });

      test('a line of text has 45 to 80 characters, with a serif and a sans', async (t) => {
        const page = await openDemo(t, { viewport: { width: 1280, height: 900 } });
        const lengths = await page.evaluate(() => {
          const main = document.querySelector('main');
          return ['var(--font-body)', 'system-ui, sans-serif'].map((font) => {
            const p = main.appendChild(document.createElement('p'));
            p.style.fontFamily = font;
            p.textContent = 'The king requests the pleasure of your company at the royal ball. '.repeat(20);
            const { height } = p.getBoundingClientRect();
            const length = p.textContent.length / Math.round(height / parseFloat(getComputedStyle(p).lineHeight));
            p.remove();
            return length;
          });
        });
        assert.ok(lengths.every((length) => length >= 45 && length <= 80), lengths.join(' '));
      });

      test('chapters have a light title in the middle and text that starts at the edge, in lines of at most 80 characters', async (t) => {
        const page = await openDemo(t, { viewport: { width: 1280, height: 900 } });
        const { titles, texts } = await page.evaluate(() => {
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
          return {
            titles: [...document.querySelectorAll('.demo-section > h2')].map((title) => getComputedStyle(title)).map(({ fontWeight, textAlign }) => `${fontWeight} ${textAlign}`),
            texts: [...document.querySelectorAll('.demo-section > p, .demo-section > details > p')].map((text) => ({ start: text.textContent.slice(0, 30), align: getComputedStyle(text).textAlign, longest: longest(text) })),
          };
        });
        assert.deepEqual([...new Set(titles)], ['400 center']);
        assert.ok(texts.length > 10);
        assert.deepEqual(texts.filter(({ align, longest }) => align !== 'start' || longest > 80), []);
      });

      test('the keyboard shows the same focus ring on everything', async (t) => {
        const page = await openDemo(t);
        const rings = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = `<a href="#">x</a> <button>x</button> <a class="button" href="#">x</a><input type="submit"><input type="text"><input type="range"><input type="file"><input type="color">
            <select><option>x</option></select><textarea></textarea><details><summary>x</summary></details><details open><summary>x</summary>x</details><label><input type="checkbox"> x</label><label><input type="radio"> x</label>`;
          return [...preview.querySelectorAll('a, button, input, select, textarea, summary')].map((element) => {
            element.focus({ focusVisible: true });
            const box = element.matches('label > *') ? element.parentElement : element;
            const { borderTopLeftRadius, outlineColor, outlineOffset, outlineStyle, outlineWidth } = getComputedStyle(box);
            return [element.type || element.localName, [outlineWidth, outlineStyle, outlineColor, outlineOffset, borderTopLeftRadius].join(' ')];
          });
        });
        const expected = rings[0][1];
        assert.match(expected, /^1px solid .* 3px 6px$/);
        assert.deepEqual(rings.filter(([, ring]) => ring !== expected), []);
      });

      test('the text of buttons is centered on its capital letters in any font', async (t) => {
        const page = await openDemo(t);
        const offsets = await page.evaluate(async () => {
          // A font that sits low in its line, with the measures of Segoe UI on Windows.
          const face = new FontFace('Low', ['Liberation Sans', 'DejaVu Sans', 'Inter', 'Arial'].map((name) => `local('${name}')`).join(), { ascentOverride: '108%', descentOverride: '25%' });
          document.fonts.add(await face.load());
          const preview = document.querySelector('.demo-example-preview');
          preview.style.setProperty('--font-interface', 'Low');
          preview.style.fontFamily = 'Low';
          preview.style.fontSize = 'var(--font-size-interface)';
          preview.innerHTML = '<button>H<i></i></button><a class="button" href="#">H<i></i></a><i id="cap" style="block-size: 1cap"></i>';
          preview.querySelectorAll('i').forEach((strut) => { strut.style.display = 'inline-block'; });
          const cap = preview.querySelector('#cap').getBoundingClientRect().height;
          return [...preview.querySelectorAll('button, .button')].map((button) => {
            const { top, height } = button.getBoundingClientRect();
            return [height, button.querySelector('i').getBoundingClientRect().bottom - cap / 2 - top - height / 2];
          });
        });
        for (const [height, offset] of offsets) {
          assert.ok(Math.abs(height - 40) < 0.1, `height ${height}`);
          assert.ok(Math.abs(offset) <= 0.6, `off by ${offset}px`);
        }
      });

      test('every dropdown has the chevron of princss, not the one of the browser', async (t) => {
        const page = await openDemo(t);
        const arrows = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<p><label>x</label><select><option>x</option></select></p><label>x <select><option>x</option></select></label><p id="hidden"><select style="display: none"><option>x</option></select></p>';
          return [...preview.children].map((parent) => {
            const select = parent.querySelector('select');
            if (CSS.supports('appearance: base-select')) return getComputedStyle(select).appearance === 'base-select' ? 'icon' : 'native';
            const arrow = getComputedStyle(parent, '::after');
            return [getComputedStyle(select).appearance, getComputedStyle(select).backgroundImage, arrow.position, parseFloat(arrow.blockSize) > 0].join(' ');
          });
        });
        const base = await page.evaluate(() => CSS.supports('appearance: base-select'));
        assert.deepEqual(arrows, base ? ['icon', 'icon', 'icon'] : ['none none absolute true', 'none none absolute true', 'none none absolute false']);
      });

      test('the chevron of a dropdown is inside of it, also from right to left', async (t) => {
        const page = await openDemo(t);
        const sides = await page.evaluate(() => {
          if (CSS.supports('appearance: base-select')) return [];
          const preview = document.querySelector('.demo-example-preview');
          return ['ltr', 'rtl'].map((dir) => {
            preview.innerHTML = `<p dir="${dir}" style="position: relative"><select><option>x</option></select></p>`;
            const { left, right } = getComputedStyle(preview.firstChild, '::after');
            return Math.round(parseFloat(dir === 'ltr' ? right : left));
          });
        });
        assert.ok(sides.every((side) => side === 13), sides.join(' '));
      });

      test('disabled controls lie flat', async (t) => {
        const page = await openDemo(t);
        const raised = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<fieldset disabled><button>x</button><input type="submit"><input type="text"><input type="checkbox"><select><option>x</option></select><select multiple></select><textarea></textarea></fieldset>';
          return [...preview.querySelectorAll('fieldset > *')].map((element) => getComputedStyle(element)).filter(({ boxShadow, cursor }) => boxShadow !== 'none' || cursor !== 'not-allowed').length;
        });
        assert.equal(raised, 0);
      });

      test('everything on the demo page itself shows its focus, too', async (t) => {
        const page = await openDemo(t);
        const missing = await page.evaluate(() => [...document.querySelectorAll('body :is(a, button, summary, pre[tabindex])')]
          .filter((element) => element.checkVisibility() && !element.closest('.demo-example-preview'))
          .filter((element) => {
            element.focus({ focusVisible: true });
            const { outlineStyle, outlineWidth } = getComputedStyle(element);
            return outlineStyle !== 'solid' || parseFloat(outlineWidth) < 1;
          })
          .map((element) => element.outerHTML.slice(0, 80)));
        assert.deepEqual(missing, []);
      });

      for (const width of [375, 1200]) {
        test(`a stroke of the pen shows the focus in the header, next to the clock and not on it, ${width}px wide`, async (t) => {
          const page = await openDemo(t, { viewport: { width, height: 800 } });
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
          await page.locator('.demo-header .demo-midnight').click();
          assert.deepEqual(names(await strokes()), expected);

          // It is drawn, unless the visitor wants less motion.
          const animation = () => page.locator('.demo-logo').evaluate((logo) => {
            logo.focus({ focusVisible: true });
            return getComputedStyle(logo, '::after').animationName;
          });
          assert.equal(await animation(), 'none');
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          assert.equal(await animation(), 'demo-stroke, demo-ink');
        });
      }

      test('focus alone does not fill a button', async (t) => {
        const page = await openDemo(t);
        const [before, after] = await page.locator('#button button:not([style])').first().evaluate((button) => {
          const { backgroundColor } = getComputedStyle(button);
          button.focus({ focusVisible: true });
          return [backgroundColor, getComputedStyle(button).backgroundColor];
        });
        assert.equal(after, before);
      });

      test('buttons, fields and selects have the same height', async (t) => {
        const page = await openDemo(t);
        for (const space of ['1rem', '0.625rem']) {
          await page.addStyleTag({ content: `:root { --space: ${space}; }` });
          const { heights, expected } = await page.evaluate(() => {
            const preview = document.querySelector('.demo-example-preview');
            preview.innerHTML = `<button>x</button><button type="submit">x</button><button style="display: inline-flex">x</button><a class="button" href="#">x</a><input type="submit"><input type="reset"><input type="button" value="x"><select><option>x</option></select>
              <select style="inline-size: 6rem"><option>A much longer name than fits</option></select>
              ${['text', 'search', 'number', 'email', 'password', 'date', 'time', 'datetime-local', 'month', 'week', 'color'].map((type) => `<input type="${type}">`).join('')}`;
            return {
              expected: 24 + 16 * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space')),
              heights: [...preview.children].map((element) => [element.type || element.localName, element.getBoundingClientRect().height]),
            };
          });
          assert.deepEqual(heights.filter(([, height]) => Math.abs(height - expected) > 0.5), [], `--space: ${space}`);
        }
      });

      test('fields fill the available width', async (t) => {
        const page = await openDemo(t);
        const narrow = await page.evaluate(() => [...document.querySelectorAll('.demo-example-preview p > :is(input, select, textarea)')]
          .filter((element) => !['file', 'color'].includes(element.type) && Math.abs(element.getBoundingClientRect().width - element.parentElement.getBoundingClientRect().width) > 0.5)
          .map((element) => element.id));
        assert.deepEqual(narrow, []);
      });

      test('`--radius: 0` makes every corner of buttons and fields square', async (t) => {
        const page = await openDemo(t);
        await page.addStyleTag({ content: ':root { --radius: 0px; }' });
        const round = await page.evaluate(() => [...document.querySelectorAll('.demo-example-preview :is(button, .button, input, select, textarea)')]
          .filter((element) => !['radio', 'range', 'file'].includes(element.type) && parseFloat(getComputedStyle(element).borderTopLeftRadius))
          .map((element) => element.type || element.localName));
        assert.deepEqual(round, []);
      });

      test('a checked box stays where the empty one was', async (t) => {
        const page = await openDemo(t);
        const tops = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          // The first and last row differ in their borders, so compare the two in between.
          preview.innerHTML = `<table>${['', '', ' checked', ''].map((state) => `<tr><td>x</td><td><input type="checkbox"${state}></td></tr>`).join('')}</table>`;
          return [...preview.querySelectorAll('input')].slice(1, 3).map((input) => {
            const [inner, outer] = [input, input.closest('td')].map((element) => element.getBoundingClientRect());
            return [inner.top - outer.top, outer.height, (inner.top + inner.bottom - outer.top - outer.bottom) / 2];
          });
        });
        assert.deepEqual(tops[1], tops[0]);
        assert.ok(Math.abs(tops[0][2]) <= 1.1, `${tops[0][2]}px off center`);
      });

      for (const colorScheme of ['light', 'dark']) {
        test(`buttons and fields keep their contrast in every state in ${colorScheme} mode`, async (t) => {
          const page = await openDemo(t, { colorScheme });
          // axe doesn't hover and skips text on gradients, so compare the colors here.
          const contrast = (locator, first, second) => locator.evaluate((element, properties) => {
            const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
            const luminance = (color) => {
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
              return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const [a, b] = properties.map((property) => luminance(getComputedStyle(property === 'page' ? document.body : element)[property === 'page' ? 'backgroundColor' : property])).sort((x, y) => y - x);
            return (a + 0.05) / (b + 0.05);
          }, [first, second]);

          for (const selector of ['button:not([style], :disabled)', '[type="submit"]', '[type="reset"]', 'button[style]']) {
            const button = page.locator(`#button .demo-example-preview ${selector}`).first();
            await page.mouse.move(0, 0);
            const rest = await contrast(button, 'color', 'backgroundColor');
            await button.hover();
            const hover = await contrast(button, 'color', 'backgroundColor');
            assert.ok(Math.min(rest, hover) >= 4.5, `${selector}: ${rest}, hover ${hover}`);
          }
          // WCAG asks for 3. Thin lines look weaker in the dark, and buttons must stand out more than fields.
          const field = colorScheme === 'dark' ? 7 : 3;
          // Your own colors stay readable on their tint, too.
          const own = page.locator('#button .demo-example-preview button').first();
          await page.mouse.move(0, 0);
          for (const color of ['light-dark(#1F5FA8, #9CC4F5)', 'light-dark(#1F6B3A, #8FD6A5)', 'light-dark(#6B3FA0, #C9B0F0)']) {
            await own.evaluate((element, value) => { element.style.setProperty('--color-button', value); }, color);
            const tinted = await contrast(own, 'color', 'backgroundColor');
            assert.ok(tinted >= 4.5, `${color}: ${tinted}`);
          }
          await own.evaluate((element) => { element.style.removeProperty('--color-button'); });
          for (const [selector, minimum] of [['#text', field], ['#select', field], ['#checkbox1', field], ['#radio1', field], ['#button button', 4]]) {
            const border = await contrast(page.locator(selector).first(), 'borderTopColor', 'page');
            assert.ok(border >= minimum, `border of ${selector}: ${border}`);
          }
          const placeholder = page.locator('#text');
          await placeholder.evaluate((element) => { element.style.color = 'var(--color-muted)'; });
          const muted = await contrast(placeholder, 'color', 'backgroundColor');
          assert.ok(muted >= 4.5, `placeholder: ${muted}`);
        });
      }

      for (const colorScheme of ['light', 'dark']) {
        test(`submit is as raised as other buttons and clearly changes on hover in ${colorScheme} mode`, async (t) => {
          const page = await openDemo(t, { colorScheme });
          const submit = page.locator('#button .demo-example-preview [type="submit"]');
          const read = (locator) => locator.evaluate((element) => {
            const { backgroundColor, backgroundImage } = getComputedStyle(element);
            const context = document.createElement('canvas').getContext('2d');
            context.fillStyle = backgroundColor;
            context.fillRect(0, 0, 1, 1);
            const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => (value / 255) ** 2.2);
            return { backgroundImage, luminance: 0.2126 * r + 0.7152 * g + 0.0722 * b };
          });
          const rest = await read(submit);
          assert.equal(rest.backgroundImage, (await read(page.locator('#button .demo-example-preview button').first())).backgroundImage);
          await submit.hover();
          const [dark, light] = [rest.luminance, (await read(submit)).luminance].sort((a, b) => a - b);
          const ratio = (light + 0.05) / (dark + 0.05);
          assert.ok(ratio >= 1.35, `only ${ratio} apart`);
        });
      }

      test('hover styles only apply where the pointer can hover', async (t) => {
        const page = await openDemo(t);
        const rules = await page.evaluate(() => {
          const found = [];
          const collect = (list, media) => {
            for (const rule of list) {
              const inside = media || (rule instanceof CSSMediaRule && rule.conditionText.replace(/\s/g, '') === '(hover:hover)');
              if (rule.selectorText?.includes(':hover') && !inside) found.push(rule.selectorText);
              if (rule.cssRules) collect(rule.cssRules, inside);
            }
          };
          for (const sheet of document.styleSheets) collect([...sheet.cssRules].filter((rule) => rule instanceof CSSLayerBlockRule), false);
          return found;
        });
        assert.deepEqual(rules, []);
      });

      test('`--color-shadow: transparent` makes everything flat', async (t) => {
        const page = await openDemo(t);
        const shadows = () => page.evaluate(() => [...document.querySelectorAll('.demo-example-preview :is(button, input, select, textarea)')]
          .filter((element) => (getComputedStyle(element).boxShadow.match(/(rgba?|color|oklab)\([^)]*\)/g) ?? []).some((color) => {
            const context = document.createElement('canvas').getContext('2d');
            context.fillStyle = color;
            context.fillRect(0, 0, 1, 1);
            return context.getImageData(0, 0, 1, 1).data[3] > 0;
          })).length);
        assert.notEqual(await shadows(), 0);
        await page.addStyleTag({ content: ':root { --color-shadow: transparent; }' });
        assert.equal(await shadows(), 0);
        const gradients = await page.evaluate(() => {
          const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          return [...document.querySelectorAll('.demo-example-preview :is(button, .button, input, select)')]
            .filter((element) => (getComputedStyle(element).backgroundImage.match(/(rgba?|color|oklab)\([^)]*\)/g) ?? []).some((color) => {
              context.clearRect(0, 0, 1, 1);
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return context.getImageData(0, 0, 1, 1).data[3] > 0;
            }))
            .map((element) => element.type || element.localName);
        });
        assert.deepEqual(gradients, []);
      });

      test('the midnight clocks look the same by day and by night, also under the pointer', async (t) => {
        const page = await openDemo(t);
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
        const page = await openDemo(t);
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
          const page = await openDemo(t, { viewport: { width, height: 800 } });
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
          // The clock hangs over the fold of the book.
          if (width >= 768) assert.ok(Math.abs((rest[1][0] + rest[1][2]) / 2 - await page.evaluate(() => document.documentElement.clientWidth / 2)) <= 1, `clock ${rest[1]}`);
        });
      }

      test('the line in the header is one piece and not part of the midnight button', async (t) => {
        const page = await openDemo(t, { viewport: { width: 1200, height: 800 } });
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
        const page = await openDemo(t);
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

      test('the text of a table starts and ends at the edge of the page text', async (t) => {
        const page = await openDemo(t);
        const { edges, columns } = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<table><tr><td><i>x</i></td><td><i>x</i></td><td class="text-end"><i>x</i></td></tr></table><table><tr><td rowspan="2">x</td><td><i>x</i></td></tr><tr><td><i>x</i></td></tr></table>';
          const [plain, spanned] = [...preview.querySelectorAll('table')].map((table) => {
            const { left, right } = table.getBoundingClientRect();
            return [...table.querySelectorAll('i')].map((text) => [text.getBoundingClientRect().left - left, right - text.getBoundingClientRect().right]);
          });
          return { edges: [plain[0][0], plain[2][1]], columns: spanned.map(([start]) => start) };
        });
        assert.ok(edges.every((edge) => Math.abs(edge) <= 1), `${edges}px from the edge`);
        assert.equal(columns[0], columns[1], 'cells below a rowspan stay in their column');
      });

      test('only the strong line stands between the rows and the footer of a table', async (t) => {
        const page = await openDemo(t);
        // Of two collapsed borders with the same width, the one of the upper cell wins.
        const [above, below] = await page.evaluate(() => {
          const table = document.querySelector('.demo-example-preview table:has(tfoot)');
          return [getComputedStyle(table.querySelector('tbody tr:last-child > *')).borderBlockEndStyle, getComputedStyle(table.querySelector('tfoot tr > *')).borderBlockStartStyle];
        });
        assert.deepEqual([above, below], ['none', 'solid']);
      });

      test('quotes are set in the book face, their source lines up with them', async (t) => {
        const page = await openDemo(t);
        const [faces, lines, starts, gap] = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<h2>x</h2><figure><blockquote><p><i>x</i></p></blockquote><figcaption><i>x</i></figcaption></figure><p>x</p>';
          const [quote, source] = preview.querySelectorAll('i');
          const box = (selector) => preview.querySelector(selector).getBoundingClientRect();
          return [
            ['h2', 'blockquote p'].map((selector) => getComputedStyle(preview.querySelector(selector)).fontFamily),
            parseFloat(getComputedStyle(quote).lineHeight) / 4,
            [quote, source].map((element) => element.getBoundingClientRect().left),
            box('figcaption').top - box('blockquote').bottom,
          ];
        });
        assert.equal(faces[1], faces[0]);
        assert.equal(lines, Math.round(lines), `line height of ${lines * 4}px`);
        assert.ok(Math.abs(starts[0] - starts[1]) <= 1, starts.join(' '));
        assert.equal(Math.round(gap), 8);
      });

      test('code and marked text have the color of the text, red is for links', async (t) => {
        const page = await openDemo(t);
        const colors = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<p>x <code>x</code> <kbd>x</kbd> <mark>x</mark></p><pre>x</pre>';
          return [...new Set([...preview.querySelectorAll('*')].map((element) => getComputedStyle(element).color))];
        });
        assert.equal(colors.length, 1, colors.join(' '));
      });

      test('details below each other are one sheet, closed as high as a field', async (t) => {
        const page = await openDemo(t);
        const { heights, radii, overlaps, starts } = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = `<input type="text">${'<details><summary>x</summary>Text without an element</details>'.repeat(3)}<hr><details open><summary><i>x</i> <b>x</b></summary><i>x</i></details>`;
          const sheets = [...preview.querySelectorAll('details')].slice(0, 3);
          const box = (element) => element.getBoundingClientRect();
          return {
            heights: [preview.querySelector('input'), ...sheets].map((element) => box(element).height),
            radii: sheets.map((sheet) => [getComputedStyle(sheet).borderTopLeftRadius, getComputedStyle(sheet).borderBottomLeftRadius].map(parseFloat)),
            overlaps: [1, 2].map((index) => Math.round(box(sheets[index - 1]).bottom - box(sheets[index]).top)),
            starts: [...preview.querySelectorAll('i')].map((element) => box(element).left),
          };
        });
        assert.deepEqual(heights, [40, 40, 40, 40]);
        assert.deepEqual(radii, [[6, 0], [0, 0], [0, 6]]);
        assert.deepEqual(overlaps, [1, 1]);
        assert.ok(Math.abs(starts[0] - starts[1]) <= 1, starts.join(' '));
      });

      test('details do not look like a dropdown: a flat sheet with a plus or a minus', async (t) => {
        const page = await openDemo(t);
        const { closed, open, shadow, outline, borders } = await page.evaluate(() => {
          const preview = document.querySelector('.demo-example-preview');
          preview.innerHTML = '<details><summary>x</summary>x</details><p><select><option>x</option></select></p><details open><summary>x</summary>x</details>';
          const [closed, open] = [...preview.querySelectorAll('summary')].map((summary) => {
            const { clipPath, rotate } = getComputedStyle(summary, '::after');
            return { clipPath, rotate };
          });
          const style = getComputedStyle(preview.querySelector('details'));
          return {
            closed,
            open,
            shadow: style.boxShadow,
            outline: getComputedStyle(preview.querySelector('summary')).outlineStyle,
            borders: [style.borderTopColor, getComputedStyle(preview.querySelector('select')).borderTopColor],
          };
        });
        assert.match(closed.clipPath, /^polygon/);
        assert.match(open.clipPath, /^inset/);
        assert.deepEqual([closed.rotate, open.rotate], ['none', 'none']);
        assert.deepEqual([shadow, outline], ['none', 'none']);
        assert.notEqual(borders[0], borders[1]);
      });

      test('dialogs follow `--radius`, their backdrop does not need shadows', async (t) => {
        const page = await openDemo(t);
        await page.addStyleTag({ content: ':root { --radius: 11px; --color-shadow: transparent; }' });
        await page.click('[commandfor="invitation"]');
        const [radius, alpha] = await page.locator('#invitation').evaluate((dialog) => {
          const context = document.createElement('canvas').getContext('2d');
          context.fillStyle = getComputedStyle(dialog, '::backdrop').backgroundColor;
          context.fillRect(0, 0, 1, 1);
          return [getComputedStyle(dialog).borderTopLeftRadius, context.getImageData(0, 0, 1, 1).data[3]];
        });
        assert.equal(radius, '11px');
        assert.ok(alpha > 100, `backdrop alpha ${alpha}`);
      });

      test('dropdowns have a gradient like buttons and no arrow as a background image', async (t) => {
        const page = await openDemo(t);
        const [button, dropdown, list] = await page.evaluate(() => ['#button button', '#select', '#select-multiple']
          .map((selector) => getComputedStyle(document.querySelector(selector)).backgroundImage));
        assert.match(button, /^linear-gradient/);
        // Firefox shows the gradient in the open list, too, so an inner shadow draws it there.
        const { base, shadow } = await page.evaluate(() => ({ base: CSS.supports('appearance: base-select'), shadow: getComputedStyle(document.querySelector('#select')).boxShadow }));
        assert.match(dropdown, base ? /^linear-gradient/ : /^none$/);
        assert.equal(shadow.includes('inset'), !base);
        assert.equal(list, 'none');
      });

      test('the code of an example stands next to it, centered and never higher than 18rem', async (t) => {
        const page = await openDemo(t, { viewport: { width: 1280, height: 900 } });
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

      test('every example has a title that does not look like the example itself', async (t) => {
        const page = await openDemo(t);
        const wrong = await page.evaluate(() => [...document.querySelectorAll('.demo-example')].flatMap((example) => {
          const title = example.querySelector(':scope > h3');
          if (!title) return [`${example.closest('section').id} has no title`];
          const { fontStyle, fontWeight } = getComputedStyle(title);
          return fontStyle === 'italic' && fontWeight === '400' ? [] : [title.textContent];
        }));
        assert.deepEqual(wrong, []);
      });

      // axe doesn't check this.
      test('radios that belong together are in a group with a name', async (t) => {
        const page = await openDemo(t);
        const nameless = await page.evaluate(() => [...document.querySelectorAll('[type="radio"]')]
          .filter((radio) => !radio.closest('fieldset')?.querySelector(':scope > legend')?.textContent.trim()).map((radio) => radio.id));
        assert.deepEqual(nameless, []);
      });

      test('the demo around the examples uses at most eight font sizes', async (t) => {
        const page = await openDemo(t, { viewport: { width: 1280, height: 900 } });
        const sizes = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *:not(.demo-example-preview *, .visually-hidden)')]
          .filter((element) => element.checkVisibility() && [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.data.trim()))
          .map((element) => Math.round(parseFloat(getComputedStyle(element).fontSize) * 10) / 10))].sort((a, b) => a - b));
        assert.ok(sizes.length <= 8, sizes.join(' '));
      });

      test('chapters are at least twice as far apart as examples', async (t) => {
        for (const width of [375, 768, 1280]) {
          const page = await openDemo(t, { viewport: { width, height: 800 } });
          const [chapter, example] = await page.evaluate(() => [
            parseFloat(getComputedStyle(document.querySelector('.demo-section')).paddingBlockStart),
            parseFloat(getComputedStyle(document.querySelector('.demo-example')).marginBlockStart),
          ]);
          assert.ok(chapter >= example * 2, `${width}px wide: ${chapter} and ${example}`);
        }
      });

      test('names in the text of the demo are never broken, like `--color-button`', async (t) => {
        for (const width of [375, 1280]) {
          const page = await openDemo(t, { viewport: { width, height: 800 } });
          const broken = await page.evaluate(() => [...document.querySelectorAll('.demo-section > p code, .demo-section > details > p code')]
            .filter((code) => code.getClientRects().length > 1).map((code) => code.textContent));
          assert.deepEqual(broken, [], `${width}px wide`);
        }
      });

      test('every picture and icon of the demo exists, the contents list every chapter', async (t) => {
        const page = await openDemo(t);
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

      test('the examples show every element, class and input type princss styles', async (t) => {
        const page = await openDemo(t);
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
