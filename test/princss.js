// Checks princss itself: the file that goes to npm on a plain page without any
// other styles. Needs a fresh `npm run build:css`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { inEveryBrowser } from './browsers.js';

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8');
const css = await read('../dist/princss.min.css');
const html = (await read('elements.html')).replace('</head>', () => `<style>${css}</style></head>`);

inEveryBrowser('princss', { load: (page) => page.setContent(html), examples: 'main' }, (openPage) => {
  test('`hidden` hides every element, `until-found` is left to the browser', async (t) => {
    const page = await openPage(t);
    const wrong = await page.evaluate(() => [...document.querySelectorAll('main *')].flatMap((element) => {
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
    const page = await openPage(t);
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
    const page = await openPage(t, { viewport: { width: 375, height: 800 } });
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
    const page = await openPage(t);
    const outline = async (selector) => {
      const element = page.locator(`main ${selector}`).first();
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
    const page = await openPage(t, { colorScheme: 'light' });
    const style = (selector) => page.locator(`#button ${selector}`).evaluate((node) => {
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
      const button = page.locator(`#button ${selector}`).first();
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
      const page = await openPage(t, { colorScheme });
      const looks = await page.evaluate(() => {
        const main = document.querySelector('main');
        main.innerHTML = `<button>x</button><input type="button" value="x"><input type="reset"><a class="button" href="#">x</a>
          <input><input type="search"><input type="date"><textarea></textarea><select multiple></select><select><option>x</option></select>`;
        const surface = rgba(getComputedStyle(main.querySelector('textarea')).backgroundColor);
        return [...main.children].map((element) => {
          const { backgroundColor, boxShadow, outlineStyle } = getComputedStyle(element);
          return {
            name: element.type || element.localName,
            // Black and white differ by 765.
            tint: rgba(backgroundColor).reduce((sum, value, index) => sum + Math.abs(value - surface[index]), 0),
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
    const page = await openPage(t, { colorScheme: 'light' });
    const styles = () => page.evaluate(() => {
      const style = (selector) => getComputedStyle(document.querySelector(`main ${selector}`));
      return [style('[type="text"]').backgroundColor, style('[type="text"]').borderTopColor, style('td').borderBottomColor, style('figcaption').color, style('[type="submit"]').backgroundColor, style('button:not([style], :disabled)').backgroundColor];
    });
    const before = await styles();
    await page.addStyleTag({ content: ':root { --color-bg: #EEF; --color-text: #114; --color-primary: #22F; --color-secondary: #226; }' });
    const after = await styles();
    assert.deepEqual(after.filter((color, index) => color === before[index]), []);
  });

  test('code, keys and small text do not stretch their line', async (t) => {
    const page = await openPage(t);
    const [plain, mixed] = await page.evaluate(() => {
      const p = document.querySelector('main').appendChild(document.createElement('p'));
      return ['x', 'x <code>x</code> <kbd>x</kbd> <small>x</small> <sup>x</sup>'].map((content) => {
        p.innerHTML = content;
        return p.getBoundingClientRect().height;
      });
    });
    assert.ok(Math.abs(mixed - plain) <= 0.5, `${plain}px, mixed ${mixed}px`);
  });

  test('line heights are factors: larger text inside gets larger lines, whatever `--space` is', async (t) => {
    const page = await openPage(t);
    const names = ['p', 'li', 'dt', 'dd', 'address', 'blockquote', 'figcaption', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'legend', 'summary'];
    for (const space of ['1rem', '0px']) {
      await page.addStyleTag({ content: `:root { --space: ${space}; }` });
      const tight = await page.evaluate((names) => {
        const main = document.querySelector('main');
        main.innerHTML = names.map((name) => `<${name}><span style="font-size: 5rem">x</span></${name}>`).join('');
        return [...main.querySelectorAll('span')].map((span) => [span.parentElement.localName, parseFloat(getComputedStyle(span).lineHeight) / parseFloat(getComputedStyle(span).fontSize)])
          .filter(([, factor]) => !(factor >= 1.14));
      }, names);
      assert.deepEqual(tight, [], `--space: ${space}`);
    }
  });

  test('the last element in a box or table cell adds no space of its own', async (t) => {
    const page = await openPage(t);
    const rest = await page.evaluate(() => {
      const main = document.querySelector('main');
      const boxes = ['blockquote', 'details', 'dialog', 'fieldset', 'div popover'].map((box) => `<${box}><p>x</p></${box.split(' ')[0]}>`);
      main.innerHTML = `${boxes.join('')}<table><tr><td><p>x</p></td></tr></table>`;
      return [...main.querySelectorAll('p')].map((p) => getComputedStyle(p).marginBlockEnd);
    });
    assert.deepEqual(rest, Array(6).fill('0px'));
  });

  test('a button in a table cell has the same space above and below', async (t) => {
    const page = await openPage(t);
    const off = await page.evaluate(() => {
      const button = document.querySelector('main td > button');
      const [inner, outer] = [button, button.parentElement].map((element) => element.getBoundingClientRect());
      return Math.abs((inner.top - outer.top) - (outer.bottom - inner.bottom));
    });
    assert.ok(off <= 1, `${off}px off center`);
  });

  test('text uses two weights, normal and 600', async (t) => {
    const page = await openPage(t);
    const weights = await page.evaluate(() => [...new Set([...document.querySelectorAll('main :is(h1, h2, h3, h4, h5, h6, p, legend, label, caption, th, td, dt, summary, button, input, select)')]
      .map((element) => getComputedStyle(element).fontWeight))].sort());
    assert.deepEqual(weights, ['400', '600']);
  });

  test('headings and `legend` have the weight of the text, bold words in them stand out', async (t) => {
    const page = await openPage(t);
    const weights = await page.evaluate(() => ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'legend'].map((name) => {
      const heading = document.querySelector('main').appendChild(document.createElement(name));
      heading.innerHTML = 'x <b>x</b>';
      return [heading, heading.firstElementChild].map((element) => getComputedStyle(element).fontWeight).join(' ');
    }));
    assert.deepEqual(weights, Array(7).fill('400 700'));
  });

  test('buttons in a `menu` are as far apart as `--space` / 2', async (t) => {
    const page = await openPage(t);
    const gap = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<menu><li><button>A</button></li><li><button>B</button></li></menu>';
      const [a, b] = [...main.querySelectorAll('button')].map((button) => button.getBoundingClientRect());
      return Math.round((b.left - a.right) * 100) / 100;
    });
    assert.equal(gap, 8);
  });

  test('`--space` on a part of the page changes all spacing there', async (t) => {
    const page = await openPage(t);
    const same = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<h2>x</h2><p>x</p><label>x</label><button>x</button><input><ul><li>x</li></ul><table><tr><td>x</td><td>x</td></tr></table><hr><p>x</p>';
      const properties = { h2: 'marginBlockEnd', p: 'marginBlockEnd', label: 'marginBlockEnd', button: 'paddingBlockStart', input: 'paddingBlockStart', ul: 'paddingInlineStart', td: 'paddingBlockStart', hr: 'marginBlockStart' };
      const read = () => Object.entries(properties).map(([element, property]) => [element, parseFloat(getComputedStyle(main.querySelector(element))[property])]);
      const before = read();
      main.style.setProperty('--space', '2rem');
      const after = read();
      return before.filter(([, value], index) => !(after[index][1] > value));
    });
    assert.deepEqual(same, []);
  });

  test('text, headings and controls follow their font properties', async (t) => {
    const page = await openPage(t);
    const fonts = (properties) => page.evaluate((style) => {
      document.documentElement.style.cssText = style;
      return [
        'main :is(h1, h2, h3, h4, h5, h6, legend, blockquote, summary, caption)',
        'main :is(p:not(blockquote *), li, dt, dd, address, figcaption)',
        'main :is(label, button, .button, input, select, textarea, progress, meter, td, th)',
      ].map((selector) => [...new Set([...document.querySelectorAll(selector)].map((element) => getComputedStyle(element).fontFamily))].join());
    }, properties);
    // The two fonts by name, then where each applies.
    assert.deepEqual(await fonts('--font-serif: SerifFont; --font-sans: SansFont'), ['SerifFont', 'SerifFont', 'SansFont']);
    assert.deepEqual(await fonts('--font-body: BodyFont; --font-interface: InterfaceFont'), ['BodyFont', 'BodyFont', 'InterfaceFont']);
    assert.deepEqual(await fonts('--font-heading: HeadingFont; --font-body: BodyFont; --font-interface: InterfaceFont'), ['HeadingFont', 'BodyFont', 'InterfaceFont']);
  });

  test('text is larger than controls, table titles are as big as text, no heading is smaller', async (t) => {
    const page = await openPage(t);
    const [text, control, caption, ...headings] = await page.evaluate(() => {
      document.querySelector('main').innerHTML = '<p>x</p><button>x</button><table><caption>x</caption></table><h6>x</h6><h5>x</h5><h4>x</h4><h3>x</h3><h2>x</h2><h1>x</h1>';
      return [...document.querySelectorAll('p, button, caption, h1, h2, h3, h4, h5, h6')].map((element) => parseFloat(getComputedStyle(element).fontSize));
    });
    assert.deepEqual([text, control, caption], [18, 16, 18]);
    assert.ok(headings.every((size, index) => size >= (headings[index - 1] ?? text)), headings.join(' '));
  });

  test('a line of text has 45 to 80 characters, with a serif and a sans', async (t) => {
    const page = await openPage(t, { viewport: { width: 1280, height: 900 } });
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

  test('the keyboard shows the same focus ring on everything that takes the focus', async (t) => {
    const page = await openPage(t);
    const rings = await page.evaluate(() => {
      // Open and closed details have different corners.
      document.querySelector('main details').open = false;
      // The page inside an `iframe` shows the focus, not the frame.
      return [...document.querySelectorAll('main *:not(iframe)')].flatMap((element) => {
        element.focus({ focusVisible: true });
        if (document.activeElement !== element) return [];
        const box = element.matches('label > *') ? element.parentElement : element;
        const { borderTopLeftRadius, outlineColor, outlineOffset, outlineStyle, outlineWidth } = getComputedStyle(box);
        // The border of `details` lies between a summary and its ring.
        const border = element.matches('summary') ? parseFloat(getComputedStyle(element.parentElement).borderTopWidth) : 0;
        // A table that scrolls and a video have square corners, so their ring has them, too.
        const radius = element.matches('.table-scroll, video') && borderTopLeftRadius === '0px' ? 6 : parseFloat(borderTopLeftRadius) + border;
        return [[element.type || element.localName, [outlineWidth, outlineStyle, outlineColor, `${parseFloat(outlineOffset) - border}px`, `${radius}px`].join(' ')]];
      });
    });
    const expected = rings[0][1];
    assert.match(expected, /^2px solid .* 2px 6px$/);
    assert.deepEqual(rings.filter(([, ring]) => ring !== expected), []);
  });

  test('the text of buttons is centered on its capital letters in any font', async (t) => {
    const page = await openPage(t);
    const offsets = await page.evaluate(async () => {
      // A font that sits low in its line, with the measures of Segoe UI on Windows.
      const face = new FontFace('Low', ['Liberation Sans', 'DejaVu Sans', 'Inter', 'Arial'].map((name) => `local('${name}')`).join(), { ascentOverride: '108%', descentOverride: '25%' });
      document.fonts.add(await face.load());
      const main = document.querySelector('main');
      main.style.setProperty('--font-interface', 'Low');
      main.style.fontFamily = 'Low';
      main.style.fontSize = 'var(--font-size-interface)';
      main.innerHTML = '<button>H<i></i></button><a class="button" href="#">H<i></i></a><i id="cap" style="block-size: 1cap"></i>';
      main.querySelectorAll('i').forEach((strut) => { strut.style.display = 'inline-block'; });
      const cap = main.querySelector('#cap').getBoundingClientRect().height;
      return [...main.querySelectorAll('button, .button')].map((button) => {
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
    const page = await openPage(t);
    const arrows = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<p><label>x</label><select><option>x</option></select></p><label>x <select><option>x</option></select></label><p id="hidden"><select style="display: none"><option>x</option></select></p>';
      return [...main.children].map((parent) => {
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
    const page = await openPage(t);
    const sides = await page.evaluate(() => {
      if (CSS.supports('appearance: base-select')) return [];
      const main = document.querySelector('main');
      return ['ltr', 'rtl'].map((dir) => {
        main.innerHTML = `<p dir="${dir}" style="position: relative"><select><option>x</option></select></p>`;
        const { left, right } = getComputedStyle(main.firstChild, '::after');
        return Math.round(parseFloat(dir === 'ltr' ? right : left));
      });
    });
    assert.ok(sides.every((side) => side === 13), sides.join(' '));
  });

  test('high contrast mode shows the value of a progress bar and the mark of the browser', async (t) => {
    const page = await openPage(t, { forcedColors: 'active' });
    const box = await page.evaluate(() => {
      document.querySelector('main').innerHTML = '<progress value="0.5"></progress><input type="radio" checked><input type="checkbox" checked>';
      const { x, y, width, height } = document.querySelector('progress').getBoundingClientRect();
      return { x, y: y + height / 2, width };
    });
    const pixel = async (part) => (await page.screenshot({ clip: { x: Math.round(box.x + box.width * part), y: Math.floor(box.y), width: 1, height: 1 } })).toString('base64');
    assert.notEqual(await pixel(0.25), await pixel(0.75), 'the bar looks empty');
    const marks = await page.evaluate(() => (matchMedia('(forced-colors: active)').matches ? [...document.querySelectorAll('main input')].map((input) => getComputedStyle(input, '::before').content) : []));
    assert.ok(marks.every((content) => /^(none|normal)$/.test(content)), marks.join());
  });

  test('disabled controls lie flat', async (t) => {
    const page = await openPage(t);
    const raised = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<fieldset disabled><button>x</button><input type="submit"><input type="text"><input type="checkbox"><select><option>x</option></select><select multiple></select><textarea></textarea></fieldset><fieldset disabled><input type="file"></fieldset>';
      const styles = [...main.querySelectorAll('fieldset > *')].map((element) => getComputedStyle(element));
      return [...styles, getComputedStyle(main.querySelector('[type="file"]'), '::file-selector-button')].filter(({ boxShadow, cursor }) => boxShadow !== 'none' || cursor !== 'not-allowed').length;
    });
    assert.equal(raised, 0);
  });

  test('whatever has a ground of its own has its own text color, too', async (t) => {
    const page = await openPage(t);
    const wrong = await page.evaluate(() => {
      const main = document.querySelector('main');
      // As on a dark area of a light page: the text around it has another color.
      main.style.color = 'rgb(255, 0, 255)';
      // Checkboxes and radios have no text, so Firefox leaves them the color around them.
      return [...main.querySelectorAll('details, dialog, input:not([type="checkbox"], [type="radio"]), pre, select, textarea, [popover]')].filter((element) => {
        const { backgroundColor, color } = getComputedStyle(element);
        return backgroundColor !== 'rgba(0, 0, 0, 0)' && color === 'rgb(255, 0, 255)';
      }).map((element) => element.outerHTML.slice(0, 80));
    });
    assert.deepEqual(wrong, []);
  });

  test('elements inside of a text set both text and background color or neither', async (t) => {
    const page = await openPage(t);
    const wrong = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<button type="submit"></button><p style="background: rgb(0, 0, 0); color: rgb(255, 255, 255)"></p>';
      return [...main.children].flatMap((parent) => ['abbr', 'b', 'cite', 'code', 'del', 'em', 'ins', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'strong', 'sub', 'sup', 'time', 'u'].filter((name) => {
        const element = parent.appendChild(document.createElement(name));
        const { backgroundColor, color } = getComputedStyle(element);
        const ownText = color !== getComputedStyle(parent).color;
        const ownBackground = backgroundColor !== 'rgba(0, 0, 0, 0)';
        return ownText !== ownBackground;
      }).map((name) => `${name} in ${parent.localName}`));
    });
    assert.deepEqual(wrong, []);
  });

  test('the focus ring is all that changes: ground, text and shadow stay', async (t) => {
    const page = await openPage(t);
    await page.addStyleTag({ content: '* { transition: none !important; }' });
    const changed = await page.evaluate(() => [...document.querySelectorAll('main *:not(iframe)')].flatMap((element) => {
      const box = element.matches('label > *') ? element.parentElement : element;
      const look = () => [box, element].map((node) => {
        const { backgroundColor, boxShadow, color } = getComputedStyle(node);
        return [backgroundColor, boxShadow, color].join(' ');
      }).join();
      const before = look();
      element.focus({ focusVisible: true });
      if (document.activeElement !== element) return [];
      const after = look();
      element.blur();
      return after === before ? [] : [`${element.outerHTML.slice(0, 80)}: ${before} -> ${after}`];
    }));
    assert.deepEqual(changed, []);
  });

  test('the calendar button in a date field has the ring of princss, not the one of the browser', async (t) => {
    const page = await openPage(t);
    const field = page.locator('#date');
    await field.evaluate((input) => { input.style.cssText = '--color-focus: #0F0; background: #00F'; });
    await field.focus();
    // Only Chrome lets the keyboard go to the button; there, not the field but something in it has the focus.
    const inside = () => field.evaluate((input) => input.matches(':focus-within:not(:focus)'));
    for (let i = 0; i < 4 && !await inside(); i++) await page.keyboard.press('Tab');
    if (!await inside()) return;

    const { x, y, width, height } = await field.boundingBox();
    const image = (await page.screenshot({ clip: { x: x + width - 40, y: y + 2, width: 38, height: height - 4 } })).toString('base64');
    const green = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      context.drawImage(bitmap, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      return pixels.filter((value, i) => i % 4 === 1 && value > 250 && pixels[i - 1] < 5 && pixels[i + 1] < 5).length;
    }, image);
    // A ring of 2px around a button of about 20px.
    assert.ok(green > 100, `${green} pixels`);
  });

  test('the focus ring is visible on light and dark grounds without a setting (3:1)', async (t) => {
    const page = await openPage(t);
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      const ratios = await page.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('i'));
        const resolve = (color) => {
          probe.style.color = color;
          return getComputedStyle(probe).color;
        };
        const ring = luminance(resolve('var(--color-focus)'));
        return ['var(--color-bg)', 'var(--color-surface)', '#fff', '#222', '#000'].map((ground) => {
          const other = luminance(resolve(ground));
          return [ground, (Math.max(ring, other) + 0.05) / (Math.min(ring, other) + 0.05)];
        });
      });
      assert.deepEqual(ratios.filter(([, ratio]) => ratio < 3), [], colorScheme);
    }
  });

  test('buttons, fields and selects have the same height', async (t) => {
    const page = await openPage(t);
    for (const space of ['1rem', '0.625rem']) {
      await page.addStyleTag({ content: `:root { --space: ${space}; }` });
      const { heights, expected } = await page.evaluate(() => {
        const main = document.querySelector('main');
        main.innerHTML = `<button>x</button><button type="submit">x</button><button style="display: inline-flex">x</button><a class="button" href="#">x</a><input type="submit"><input type="reset"><input type="button" value="x"><select><option>x</option></select>
          <select style="inline-size: 6rem"><option>A much longer name than fits</option></select>
          ${['text', 'search', 'number', 'email', 'password', 'date', 'time', 'datetime-local', 'month', 'week', 'color'].map((type) => `<input type="${type}">`).join('')}`;
        return {
          expected: 24 + 16 * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space')),
          heights: [...main.children].map((element) => [element.type || element.localName, element.getBoundingClientRect().height]),
        };
      });
      assert.deepEqual(heights.filter(([, height]) => Math.abs(height - expected) > 0.5), [], `--space: ${space}`);
    }
  });

  test('fields in paragraphs are as far apart as `--space`', async (t) => {
    const page = await openPage(t);
    const gap = await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<form id="gap" style="--space: 20px"><p><label for="gap1">One</label><input id="gap1"></p><p><label for="gap2">Two</label><input id="gap2"></p></form>');
      return document.querySelector('[for="gap2"]').getBoundingClientRect().top - document.querySelector('#gap1').getBoundingClientRect().bottom;
    });
    assert.ok(Math.abs(gap - 20) < 1, `${gap}px`);
  });

  test('fields fill the available width', async (t) => {
    const page = await openPage(t);
    const narrow = await page.evaluate(() => [...document.querySelectorAll('main p > :is(input, select, textarea)')]
      .filter((element) => !['file', 'color'].includes(element.type) && Math.abs(element.getBoundingClientRect().width - element.parentElement.getBoundingClientRect().width) > 0.5)
      .map((element) => element.id));
    assert.deepEqual(narrow, []);
  });

  test('`--radius: 0` makes every corner of buttons and fields square', async (t) => {
    const page = await openPage(t);
    await page.addStyleTag({ content: ':root { --radius: 0px; }' });
    const round = await page.evaluate(() => [...document.querySelectorAll('main :is(button, .button, input, select, textarea)')]
      .filter((element) => !['radio', 'range', 'file'].includes(element.type) && parseFloat(getComputedStyle(element).borderTopLeftRadius))
      .map((element) => element.type || element.localName));
    assert.deepEqual(round, []);
  });

  test('a checked box stays where the empty one was', async (t) => {
    const page = await openPage(t);
    const tops = await page.evaluate(() => {
      const main = document.querySelector('main');
      // The first and last row differ in their borders, so compare the two in between.
      main.innerHTML = `<table>${['', '', ' checked', ''].map((state) => `<tr><td>x</td><td><input type="checkbox"${state}></td></tr>`).join('')}</table>`;
      return [...main.querySelectorAll('input')].slice(1, 3).map((input) => {
        const [inner, outer] = [input, input.closest('td')].map((element) => element.getBoundingClientRect());
        return [inner.top - outer.top, outer.height, (inner.top + inner.bottom - outer.top - outer.bottom) / 2];
      });
    });
    assert.deepEqual(tops[1], tops[0]);
    assert.ok(Math.abs(tops[0][2]) <= 1.1, `${tops[0][2]}px off center`);
  });

  for (const colorScheme of ['light', 'dark']) {
    test(`buttons and fields keep their contrast in every state in ${colorScheme} mode`, async (t) => {
      const page = await openPage(t, { colorScheme });
      // axe doesn't hover and skips text on gradients, so compare the colors here.
      const contrast = (locator, first, second) => locator.evaluate((element, properties) => {
        const [a, b] = properties.map((property) => luminance(getComputedStyle(property === 'page' ? document.body : element)[property === 'page' ? 'backgroundColor' : property])).sort((x, y) => y - x);
        return (a + 0.05) / (b + 0.05);
      }, [first, second]);

      for (const selector of ['button:not([style], :disabled)', '[type="submit"]', '[type="reset"]', 'button[style]']) {
        const button = page.locator(`#button ${selector}`).first();
        await page.mouse.move(0, 0);
        const rest = await contrast(button, 'color', 'backgroundColor');
        await button.hover();
        const hover = await contrast(button, 'color', 'backgroundColor');
        assert.ok(Math.min(rest, hover) >= 4.5, `${selector}: ${rest}, hover ${hover}`);
      }
      // WCAG asks for 3. Thin lines look weaker in the dark, and buttons must stand out more than fields.
      const field = colorScheme === 'dark' ? 7 : 3;
      // Your own colors stay readable on their tint, too.
      const own = page.locator('#button button').first();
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
      const page = await openPage(t, { colorScheme });
      const submit = page.locator('#button [type="submit"]');
      const read = (locator) => locator.evaluate((element) => {
        const { backgroundColor, backgroundImage } = getComputedStyle(element);
        return { backgroundImage, luminance: luminance(backgroundColor) };
      });
      const rest = await read(submit);
      assert.equal(rest.backgroundImage, (await read(page.locator('#button button').first())).backgroundImage);
      await submit.hover();
      const [dark, light] = [rest.luminance, (await read(submit)).luminance].sort((a, b) => a - b);
      const ratio = (light + 0.05) / (dark + 0.05);
      assert.ok(ratio >= 1.35, `only ${ratio} apart`);
    });
  }

  test('hover styles only apply where the pointer can hover', async (t) => {
    const page = await openPage(t);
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

  test('each shadow has one purpose and one property', async (t) => {
    const page = await openPage(t);
    await page.addStyleTag({ content: `:root {
      --shadow-raised: 1px 0 red;
      --shadow-sunken: 2px 0 red;
      --shadow-pressed: 3px 0 red;
      --shadow-floating: 4px 0 red;
    }` });
    await page.evaluate(() => {
      document.querySelector('main').innerHTML = `<button>x</button><button type="submit">x</button><select><option>x</option></select>
        <input><input type="date"><textarea></textarea><select multiple></select><input type="checkbox"><input type="radio">
        <dialog>x</dialog><div popover>x</div>`;
    });
    // The property that sets the last shadow: others, like the stack of a dialog, come first.
    const used = () => page.evaluate(() => [...document.querySelectorAll('main > *')]
      .map((element) => ['raised', 'sunken', 'pressed', 'floating'][getComputedStyle(element).boxShadow.match(/(\d)px 0px 0px 0px$/)?.[1] - 1]));
    assert.deepEqual(await used(), [...Array(3).fill('raised'), ...Array(6).fill('sunken'), 'floating', 'floating']);

    await page.hover('main > button');
    await page.mouse.down();
    assert.equal((await used())[0], 'pressed');
    await page.mouse.up();
  });

  test('a removed shadow leaves the stack of a dialog and the gradient of a dropdown', async (t) => {
    const page = await openPage(t);
    const shadows = () => page.evaluate(() => ['dialog', '#select'].map((selector) => getComputedStyle(document.querySelector(selector)).boxShadow));
    const before = await shadows();
    await page.addStyleTag({ content: ':root { --shadow-raised: 0 0 transparent; --shadow-floating: 0 0 transparent; }' });
    const after = await shadows();
    assert.notDeepEqual(after, before);
    assert.ok(after.every((shadow) => shadow !== 'none'), after.join(' | '));
  });

  test('`--color-shadow: transparent` makes everything flat', async (t) => {
    const page = await openPage(t);
    const shadows = () => page.evaluate(() => [...document.querySelectorAll('main :is(button, input, select, textarea)')]
      .filter((element) => (getComputedStyle(element).boxShadow.match(/(rgba?|color|oklab)\([^)]*\)/g) ?? []).some((color) => rgba(color)[3] > 0)).length);
    assert.notEqual(await shadows(), 0);
    await page.addStyleTag({ content: ':root { --color-shadow: transparent; }' });
    assert.equal(await shadows(), 0);
    const gradients = await page.evaluate(() => [...document.querySelectorAll('main :is(button, .button, input, select)')]
      .filter((element) => (getComputedStyle(element).backgroundImage.match(/(rgba?|color|oklab)\([^)]*\)/g) ?? []).some((color) => rgba(color)[3] > 0))
      .map((element) => element.type || element.localName));
    assert.deepEqual(gradients, []);
  });

  test('the text of a table starts and ends at the edge of the page text', async (t) => {
    const page = await openPage(t);
    const { edges, columns } = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<table><tr><td><i>x</i></td><td><i>x</i></td><td class="text-end"><i>x</i></td></tr></table><table><tr><td rowspan="2">x</td><td><i>x</i></td></tr><tr><td><i>x</i></td></tr></table>';
      const [plain, spanned] = [...main.querySelectorAll('table')].map((table) => {
        const { left, right } = table.getBoundingClientRect();
        return [...table.querySelectorAll('i')].map((text) => [text.getBoundingClientRect().left - left, right - text.getBoundingClientRect().right]);
      });
      return { edges: [plain[0][0], plain[2][1]], columns: spanned.map(([start]) => start) };
    });
    assert.ok(edges.every((edge) => Math.abs(edge) <= 1), `${edges}px from the edge`);
    assert.equal(columns[0], columns[1], 'cells below a rowspan stay in their column');
  });

  test('the lines of a table header go through an empty corner cell', async (t) => {
    const page = await openPage(t);
    const [corner, title] = await page.evaluate(() => {
      const main = document.querySelector('main');
      // An empty cell is no title for anything, so it is a `td`.
      main.innerHTML = '<table><thead><tr><td></td><th scope="col">Monday</th></tr></thead><tbody><tr><th scope="row">Ball</th><td>20:00</td></tr></tbody></table>';
      return [...main.querySelectorAll('thead tr > *')].map((cell) => {
        const { borderBlockStart, borderBlockEnd, verticalAlign } = getComputedStyle(cell);
        return [borderBlockStart, borderBlockEnd, verticalAlign].join(', ');
      });
    });
    assert.equal(corner, title);
  });

  test('only the strong line stands between the rows and the footer of a table', async (t) => {
    const page = await openPage(t);
    // Of two collapsed borders with the same width, the one of the upper cell wins.
    const [above, below] = await page.evaluate(() => {
      const table = document.querySelector('main table:has(tfoot)');
      return [getComputedStyle(table.querySelector('tbody tr:last-child > *')).borderBlockEndStyle, getComputedStyle(table.querySelector('tfoot tr > *')).borderBlockStartStyle];
    });
    assert.deepEqual([above, below], ['none', 'solid']);
  });

  test('quotes are set in the book face, their source lines up with them', async (t) => {
    const page = await openPage(t);
    const [faces, starts, gap] = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<h2>x</h2><figure><blockquote><p><i>x</i></p></blockquote><figcaption><i>x</i></figcaption></figure><p>x</p>';
      const [quote, source] = main.querySelectorAll('i');
      const box = (selector) => main.querySelector(selector).getBoundingClientRect();
      return [
        ['h2', 'blockquote p'].map((selector) => getComputedStyle(main.querySelector(selector)).fontFamily),
        [quote, source].map((element) => element.getBoundingClientRect().left),
        box('figcaption').top - box('blockquote').bottom,
      ];
    });
    assert.equal(faces[1], faces[0]);
    assert.ok(Math.abs(starts[0] - starts[1]) <= 1, starts.join(' '));
    assert.equal(Math.round(gap), 8);
  });

  test('code and marked text have the color of the text, red is for links', async (t) => {
    const page = await openPage(t);
    const colors = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<p>x <code>x</code> <kbd>x</kbd> <mark>x</mark></p><pre>x</pre>';
      return [...new Set([...main.querySelectorAll('*')].map((element) => getComputedStyle(element).color))];
    });
    assert.equal(colors.length, 1, colors.join(' '));
  });

  test('details below each other are one sheet, closed as high as a field', async (t) => {
    const page = await openPage(t);
    const { heights, radii, overlaps, starts } = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = `<input type="text">${'<details><summary>x</summary>Text without an element</details>'.repeat(3)}<hr><details open><summary><i>x</i> <b>x</b></summary><i>x</i></details>`;
      const sheets = [...main.querySelectorAll('details')].slice(0, 3);
      const box = (element) => element.getBoundingClientRect();
      return {
        heights: [main.querySelector('input'), ...sheets].map((element) => box(element).height),
        radii: sheets.map((sheet) => [getComputedStyle(sheet).borderTopLeftRadius, getComputedStyle(sheet).borderBottomLeftRadius].map(parseFloat)),
        overlaps: [1, 2].map((index) => Math.round(box(sheets[index - 1]).bottom - box(sheets[index]).top)),
        starts: [...main.querySelectorAll('i')].map((element) => box(element).left),
      };
    });
    assert.deepEqual(heights, [40, 40, 40, 40]);
    assert.deepEqual(radii, [[6, 0], [0, 0], [0, 6]]);
    assert.deepEqual(overlaps, [1, 1]);
    assert.ok(Math.abs(starts[0] - starts[1]) <= 1, starts.join(' '));
  });

  test('details do not look like a dropdown: a flat sheet with a plus or a minus', async (t) => {
    const page = await openPage(t);
    const { closed, open, shadow, outline, borders } = await page.evaluate(() => {
      const main = document.querySelector('main');
      main.innerHTML = '<details><summary>x</summary>x</details><p><select><option>x</option></select></p><details open><summary>x</summary>x</details>';
      const [closed, open] = [...main.querySelectorAll('summary')].map((summary) => {
        const { clipPath, rotate } = getComputedStyle(summary, '::after');
        return { clipPath, rotate };
      });
      const style = getComputedStyle(main.querySelector('details'));
      return {
        closed,
        open,
        shadow: style.boxShadow,
        outline: getComputedStyle(main.querySelector('summary')).outlineStyle,
        borders: [style.borderTopColor, getComputedStyle(main.querySelector('select')).borderTopColor],
      };
    });
    assert.match(closed.clipPath, /^polygon/);
    assert.match(open.clipPath, /^inset/);
    assert.deepEqual([closed.rotate, open.rotate], ['none', 'none']);
    assert.deepEqual([shadow, outline], ['none', 'none']);
    assert.notEqual(borders[0], borders[1]);
  });

  test('dialogs follow `--radius`, their backdrop does not need shadows', async (t) => {
    const page = await openPage(t);
    await page.addStyleTag({ content: ':root { --radius: 11px; --color-shadow: transparent; }' });
    await page.click('[commandfor="dialog"]');
    const [radius, alpha] = await page.locator('#dialog').evaluate((dialog) => [getComputedStyle(dialog).borderTopLeftRadius, rgba(getComputedStyle(dialog, '::backdrop').backgroundColor)[3]]);
    assert.equal(radius, '11px');
    assert.ok(alpha > 100, `backdrop alpha ${alpha}`);
  });

  test('dropdowns have a gradient like buttons and no arrow as a background image', async (t) => {
    const page = await openPage(t);
    const [button, dropdown, list] = await page.evaluate(() => ['#button button', '#select', '#select-multiple']
      .map((selector) => getComputedStyle(document.querySelector(selector)).backgroundImage));
    assert.match(button, /^linear-gradient/);
    // Firefox shows the gradient in the open list, too, so an inner shadow draws it there.
    const { base, shadow } = await page.evaluate(() => ({ base: CSS.supports('appearance: base-select'), shadow: getComputedStyle(document.querySelector('#select')).boxShadow }));
    assert.match(dropdown, base ? /^linear-gradient/ : /^none$/);
    assert.equal(shadow.includes('inset'), !base);
    assert.equal(list, 'none');
  });
});
