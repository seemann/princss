# 👑 princss

A small and simple CSS starting point so you can feel like a princess.

Plain CSS, no build step and no classes needed for most elements. Light and
dark mode, right-to-left support and visible keyboard focus are included.

See it all on the [demo page and styleguide](https://princss.manuelseemann.de/).

## Getting started

Add one stylesheet and your plain HTML is ready for the ball. Most elements
need no class.

### From a CDN

Link the file in the `head` of your page, no install needed:

```html
<!-- princss guide: https://cdn.jsdelivr.net/npm/@seemann/princss@2/README.md -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@seemann/princss@2/dist/princss.min.css">
```

The comment tells people and AI agents who work on the page where to read how
princss works. `@2` gets the latest 2.x version. For the readable, commented
file, use `princss.css` instead. Both files are also on
[unpkg](https://unpkg.com/@seemann/princss@2/dist/princss.min.css).

### With npm

```shell
npm install @seemann/princss
```

With a bundler such as Vite, import it in your CSS:

```css
@import "@seemann/princss";
```

Without a bundler, link `node_modules/@seemann/princss/dist/princss.css` or
copy the file into your project.

### As a download

Get `princss.css` to read and edit, or the smaller `princss.min.css`, from
the [latest release](https://github.com/seemann/princss/releases/latest).

### Make it yours

Colors, fonts, font size, line height, spacing, corners and the page width
are custom properties. Override them in your own CSS:

```css
:root {
  --color-primary: light-dark(#7048E8, #B197FC);
  --font-body: Georgia, serif;
  --radius-button: 0;
}
```

All properties are listed under [Colors](#colors) and
[Other custom properties](#other-custom-properties).

### Add your own styles

All of princss sits in the cascade layer `princss`. Your own styles outside a
layer always win, whatever their selector or load order. If you use layers
yourself, set the order before any stylesheet loads, with princss first:

```css
@layer princss, app;
```

The one exception is the `hidden` attribute: it always hides an element, even
if your own styles set `display`. To show the element, remove the attribute.

### Upgrade from 1.x

Version 2 has a new look, and pages made with 1.x look different with it. A CDN
link with `@1` stays on 1.x until you change it to `@2`. No class or custom
property was removed, but some work differently:

- Buttons take their color from `--color-secondary`, no longer from
  `--color-primary`. If you set only the primary color, set the secondary color
  or `--color-button`, too. The text of buttons needs a
  [stronger color](#colors) than links.
- `--font-body` sets the font of text and headings only. Buttons, fields, labels
  and tables use `--font-interface`.
- Text is 18px instead of 16px, in a book face instead of the system font.
  Controls and tables stay at 16px and follow `--font-size`.
- Buttons have the small corners of fields instead of round ends, and headings
  are no longer bold.
- princss draws checkboxes, radios, ranges and progress bars itself, in
  `--color-primary`. Your own `accent-color` no longer changes them.
- In Firefox, princss draws the arrow of a select with the `::after` of its
  parent element. Don't use that `::after` for something else.

To keep the colors, fonts and sizes of 1.x, add these values to your own CSS.
Only the pink of buttons is stronger, so it is readable on their tint:

```css
:root {
  --color-primary: light-dark(#BF406A, #ED82A6);
  --color-secondary: light-dark(#7A43B1, #AF86EA);
  --color-bg: light-dark(#FFF2F6, #221D21);
  --color-text: light-dark(#303841, #E6E8EB);
  --color-on-primary: light-dark(#FFF, #221D21);
  --color-on-secondary: light-dark(#FFF, #221D21);
  --color-button: light-dark(#A5305A, #F5AAC3);
  --color-on-button: var(--color-on-primary);
  --font-body: var(--font-sans);
  --font-size: 1rem;
  --font-size-interface: 1rem;
  --measure: 65ch;
  --radius: 0.25rem;
  --radius-button: 100vmax;
  --scale: 1.2;
}

@media (width >= 48rem) {
  :root {
    --scale: 1.25;
  }
}
```

## Elements

princss styles plain HTML elements. Each part has its own section on the
demo page:

- [Typography](https://princss.manuelseemann.de/#typography): Headings,
  text, quotes, code, lists and details need no class. Headings scale with
  `--font-size`, and lines of text end at `--measure`, about 65 characters.
  Put buttons in a `menu` to get a toolbar.
- [Button](https://princss.manuelseemann.de/#button): Buttons share one
  look, whether they are a `button`, an `input` or part of a file field.
  Text, border and tint come from `--color-button`, and buttons with
  `type="submit"` are filled with it. Reset buttons use the muted color. Set
  `--color-button` on a button to give it its own color. To make a link look
  like a button, add `.button`.
- [Dialog](https://princss.manuelseemann.de/#dialog): Dialogs and popovers
  need no class and use the page colors.
- [Form](https://princss.manuelseemann.de/#form): Text fields, selects
  and textareas share one look and fill the available width. Put each label and
  its field in a `p`, so there is space between them. Put checkboxes and radios
  inside their label, so both line up. If the text has a link or bold words in
  it, wrap the whole text in a `span`.
- [Table](https://princss.manuelseemann.de/#table): Tables fill the
  available width. Wrap wide ones in `.table-scroll`, so they scroll sideways
  on small screens. Add `.text-end` to the cells of a column with numbers, so
  the digits line up.
- [Media](https://princss.manuelseemann.de/#media): Images, videos, canvas,
  SVG and iframes never grow wider than their container. Set `width` and `height` on
  images, so the page doesn't jump while they load.

Checkboxes inside their label:

```html
<label><input type="checkbox"> Remember me</label>
<label><input type="checkbox"> <span>I accept the <a href="/terms">terms</a></span></label>
```

## Colors

Light and dark mode follow the system setting. Each color is a custom
property with `light-dark()`:

| Property               | Light     | Dark      | Used for                                 |
| ---------------------- | --------- | --------- | ---------------------------------------- |
| `--color-bg`           | `#FDF1F0` | `#1F1717` | Page background                          |
| `--color-text`         | `#2D2423` | `#EFE1E0` | Text                                     |
| `--color-primary`      | `#A3263A` | `#F08E94` | Links, focus, checkboxes, `mark`         |
| `--color-secondary`    | `#7D3F2A` | `#EBCDBF` | Buttons                                  |
| `--color-on-primary`   | `#FFFAF9` | `#1F1717` | Text on the primary color                |
| `--color-on-secondary` | `#FFFAF9` | `#1F1717` | Text on the secondary color              |

The other colors follow from these. Override one only if you want it to differ:

| Property            | Made from                               | Used for                                       |
| ------------------- | --------------------------------------- | ---------------------------------------------- |
| `--color-link`      | `--color-primary`                       | Links                                          |
| `--color-focus`     | `--color-primary`, as bright as gray    | Keyboard focus ring                            |
| `--color-button`    | `--color-secondary`                     | Text, border, tint and fill of buttons         |
| `--color-on-button` | `--color-on-secondary`                  | Text on submit and hovered buttons             |
| `--color-surface`   | background and white, in dark mode text | Fields, dialogs                                |
| `--color-border`    | text and background                     | Borders of fields                              |
| `--color-line`      | text and background                     | Lines of tables, `hr`, details, dialogs        |
| `--color-shadow`    | text, in dark mode black                | Shadows, `transparent` makes all flat          |
| `--color-muted`     | text and background                     | Captions, placeholders, reset buttons          |

All text colors meet WCAG AA contrast (at least 4.5:1) in both modes. If you
change the primary or secondary color, check that the text on it is still
readable, and set `--color-on-primary` or `--color-on-secondary` if not.

If your own background is dark in both modes, also set `color-scheme: dark`
(see below). Otherwise princss mixes light fields for it, and your light text
isn't readable on them.

If only a part of the page gets its own base colors, set the colors and
shadows that follow from them there too.

The focus ring is visible on light and dark backgrounds. On one of middle
brightness, like a strong red or brown, set `--color-focus` yourself.

princss has no warning color. To make a button stand out, for example to
delete something, set `--color-button` in your own CSS. The tint, hover and
the pressed state follow:

```css
.delete {
  --color-button: light-dark(#B3261E, #FFA08C);
}
```

The text sits on a tint of its own color, so that color needs more contrast
than other text: about 6:1 to the page background in light mode and 9.5:1 in
dark mode.

If the text of the hovered button isn't readable on your color, set
`--color-on-button` too.

To force one scheme for the whole page, set `color-scheme` on `:root`:

```css
:root {
  color-scheme: dark;
}
```

A single section also needs its own background and text color, because it
inherits the text color of the page:

```css
.dark-section {
  background-color: var(--color-bg);
  color: var(--color-text);
  color-scheme: dark;
}
```

## Other custom properties

| Property                | Default           | Used for                                |
| ----------------------- | ----------------- | --------------------------------------- |
| `--font-serif`          | book serifs       | Text and headings                       |
| `--font-sans`           | `system-ui`       | Controls and tables                     |
| `--font-body`           | `--font-serif`    | Text                                    |
| `--font-heading`        | `--font-body`     | Headings, `legend`, `caption`, quotes   |
| `--font-interface`      | `--font-sans`     | Buttons, fields, labels and tables      |
| `--font-mono`           | monospace fonts   | `code`, `kbd`, `pre`, `samp`            |
| `--font-size`           | `1.125rem`        | Text, headings scale with it            |
| `--font-size-interface` | `1rem`            | Controls and tables, from `--font-size` |
| `--line-height`         | `1.5`             | Line height of text and controls        |
| `--scale`               | `1.125` / `1.175` | Ratio between heading levels            |
| `--space`               | `1rem`            | Margins, paddings and gaps              |
| `--measure`             | `30em`            | Maximum line length of text             |
| `--layout-max`          | `70rem`           | Maximum width of `.layout`              |
| `--radius`              | `0.375rem`        | Corners, half of it on small things     |
| `--radius-button`       | `--radius`        | Corners of buttons                      |
| `--grid-min`            | `15rem`           | Minimum column width of `.grid`         |
| `--shadow-raised`       | small, soft       | Buttons, dropdowns, handle of ranges    |
| `--shadow-sunken`       | small, inside     | Fields, checkboxes, radios              |
| `--shadow-pressed`      | stronger, inside  | Buttons while they are pressed          |
| `--shadow-floating`     | large, soft       | Dialogs and popovers                    |

One line removes all shadows:

```css
:root {
  --color-shadow: transparent;
}
```

To change a single one, give it your own `box-shadow`. `0 0 transparent`
removes it (`none` would also remove the paper edges of dialogs).

All spacing is a multiple of `--space`. Set it on `:root`, or on a part of the
page to make only that part tighter or looser:

```css
.compact {
  --space: 0.625rem;
}
```

## Layout

`.layout` centers the page and limits its width. `.grid` fits as many columns
as there is room for, each at least `--grid-min` wide, without a media query.
Set `--grid-min` (default `15rem`) on `:root`, a parent or the grid.

Styles are mobile first, with two breakpoints as plain range media queries
in `rem`:

| Name   | Media query                | Pixels |
| ------ | -------------------------- | ------ |
| Medium | `@media (width >= 48rem)`  | 768    |
| Large  | `@media (width >= 64rem)`  | 1024   |

Custom properties can't be used in media queries, so copy these values into
your own queries. Where possible, prefer layouts that adapt without a
breakpoint, like `.grid`.

## Utilities

A few helper classes for alignment, overflow and accessibility:

- `.text-start`, `.text-center`, `.text-end` align text.
- `.truncate` cuts text off after one line with an ellipsis.
- `.visually-hidden` hides content visually but keeps it for screen readers.
- `.table-scroll` lets wide tables scroll sideways. Absolutely
  positioned content inside, like a menu in a cell, scrolls along.

## Development

The demo page is `index.html`. Its own styles live in `demo/demo.css` and
are not part of princss.

Requirements: Node.js 26 (see `.nvmrc`). Install the dependencies first:

```shell
npm install
```

| Task                               | Command             |
| ---------------------------------- | ------------------- |
| Start the demo with reload         | `npm start`         |
| Build the demo into `site/`        | `npm run build`     |
| Build `dist/princss(.min).css`     | `npm run build:css` |
| Lint the CSS                       | `npm run lint`      |
| Run all tests                      | `npm test`          |

Tooling:

- [Vite](https://vite.dev/) serves and builds the demo page and bundles
  `src/index.css` into `dist/princss.css` and `dist/princss.min.css`
  without rewriting the CSS for older browsers.
- [Stylelint](https://stylelint.io/) with `stylelint-config-standard` and
  alphabetical property order.
- [Playwright](https://playwright.dev/) opens a plain page with princss and the
  built demo in Chrome, Firefox and WebKit, the engine of Safari. There,
  [axe](https://github.com/dequelabs/axe-core) checks the accessibility in
  light and dark mode, and more tests check the layout and the behavior.

`npm test` needs both builds and an installed Chrome. `npm run test:princss`
and `npm run test:demo` run one half, with only its build. Install the other two
browsers once, and again after an update of Playwright:

```shell
npx playwright-core install firefox webkit
```

## License

[MIT](LICENSE)
