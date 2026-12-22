# 👑 princss

A small and simple CSS starting point so you can feel like a princess.

Plain CSS, no build step and no classes needed for most elements. Light and
dark mode, right-to-left support and visible keyboard focus are included.

See it all on the [demo page and styleguide](https://princss.manuelseemann.de/).

## Getting started

Add one stylesheet and your plain HTML is ready for the ball. No classes
needed for most elements.

### From a CDN

Link it in the `head` of your page, no install needed:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@seemann/princss@1/dist/princss.min.css">
```

`@1` gets the latest 1.x version. For the readable, commented file, use
`princss.css` instead. Both files are also on
[unpkg](https://unpkg.com/@seemann/princss@1/dist/princss.min.css).

### With npm

```shell
npm install @seemann/princss
```

Then import it in your CSS if you use a bundler such as Vite:

```css
@import "@seemann/princss";
```

Without a bundler, link `node_modules/@seemann/princss/dist/princss.css` or
copy the file into your project.

### As a download

Every [release](https://github.com/seemann/princss/releases) has
`princss.css` and `princss.min.css` attached.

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

All of princss sits in the cascade layer `princss`, so your own styles always
win, whatever their selector or load order. If you use cascade layers
yourself, name princss first:

```css
@layer princss, app;
```

All properties are listed under [Colors](#colors) and
[Other custom properties](#other-custom-properties).

## Elements

princss styles plain HTML elements. Each part has its own section on the
demo page:

- [Typography](https://princss.manuelseemann.de/#typography): Headings,
  text, quotes, code, lists and details need no class.
- [Button](https://princss.manuelseemann.de/#button): Buttons, submit and
  reset inputs and file inputs need no class. Reset buttons use the
  secondary color. Add `.button` to a link to make it look the same.
- [Dialog](https://princss.manuelseemann.de/#dialog): Dialogs and popovers
  need no class and use the page colors.
- [Form](https://princss.manuelseemann.de/#form): Form controls need no
  class. Text fields and selects share one look. Put checkboxes and radios
  inside their label.
- [Table](https://princss.manuelseemann.de/#table): Tables need no class.
  Wrap wide ones in `.table-scroll`.
- [Media](https://princss.manuelseemann.de/#media): Images, videos, canvas
  and SVG never grow wider than their container.

A checkbox inside its label:

```html
<label><input type="checkbox"> Remember me</label>
```

## Colors

Colors follow the system setting. Set `color-scheme: light` or `dark` to
force one. Each color is a custom property with `light-dark()`:

| Property               | Light     | Dark      | Used for                                   |
| ---------------------- | --------- | --------- | ------------------------------------------ |
| `--color-primary`      | `#BF406A` | `#ED82A6` | Links, buttons, focus ring, fields, code   |
| `--color-secondary`    | `#7A43B1` | `#AF86EA` | `mark`, `blockquote`, `kbd`, reset buttons |
| `--color-bg`           | `#FFF2F6` | `#221D21` | Page background                            |
| `--color-text`         | `#303841` | `#E6E8EB` | Text, borders of fields and tables         |
| `--color-on-primary`   | `#FFFFFF` | `#221D21` | Text on the primary color                  |
| `--color-on-secondary` | `#FFFFFF` | `#221D21` | Text on the secondary color                |
| `--color-link`         | primary   | primary   | Links                                      |
| `--color-focus`        | primary   | primary   | Keyboard focus ring                        |

All text colors meet WCAG AA contrast (at least 4.5:1) in both modes.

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

| Property          | Default         | Used for                         |
| ----------------- | --------------- | -------------------------------- |
| `--font-body`     | `system-ui`     | Body text                        |
| `--font-mono`     | monospace fonts | `code`, `kbd`, `pre`, `samp`     |
| `--font-size`     | `1rem`          | Body text, headings scale with it |
| `--line-height`   | `1.5`           | Line height of text and controls |
| `--scale`         | `1.2` / `1.25`  | Ratio between heading levels     |
| `--space`         | `1rem`          | Margins, paddings and gaps       |
| `--measure`       | `65ch`          | Maximum line length of text      |
| `--layout-max`    | `70rem`         | Maximum width of `.layout`       |
| `--radius`        | `0.25rem`       | Corners of fields and code       |
| `--radius-button` | `100vmax`       | Corners of buttons (a pill)      |
| `--grid-min`      | `15rem`         | Minimum column width of `.grid`  |

## Layout

`.layout` centers the page. `.grid` fits as many columns as there is room
for, each at least `--grid-min` wide (default `15rem`); set it on `:root`, a
parent or the grid.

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

A few helpers for alignment, overflow and accessibility:

- `.text-start`, `.text-center`, `.text-end` align text.
- `.truncate` cuts text off after one line with an ellipsis.
- `.visually-hidden` hides content visually but keeps it for screen readers.
- `.table-scroll` lets wide tables scroll sideways.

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

Tooling:

- [Vite](https://vite.dev/) serves and builds the demo page and bundles
  `src/index.css` into `dist/princss.css` and `dist/princss.min.css`
  without rewriting the CSS for older browsers.
- [Stylelint](https://stylelint.io/) with `stylelint-config-standard` and
  alphabetical property order.

## License

[MIT](LICENSE)
