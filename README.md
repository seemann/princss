# 👸 princss

A small and simple CSS starting point so you can feel like a princess.

Includes light and dark mode, logical properties for right-to-left support
and visible keyboard focus via `:focus-visible`.

## Usage

Link the stylesheet in the `head` of your page. That's it: no build step and
no classes needed for most elements.

From a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@seemann/princss@1/dist/princss.min.css">
```

`@1` gets the latest 1.x version. For the readable, commented file, use
`princss.css` instead. Both files are also on
[unpkg](https://unpkg.com/@seemann/princss@1/dist/princss.min.css).

With npm:

```shell
npm install @seemann/princss
```

```css
@import "@seemann/princss";
```

The import works with bundlers such as Vite. Without one, link
`node_modules/@seemann/princss/dist/princss.css` or copy the file into your
project.

As a download: every [release](https://github.com/seemann/princss/releases)
has `princss.css` and `princss.min.css` attached.

## No classes needed

princss styles plain HTML elements: headings, text, lists, tables, media
and every form control, including buttons, text fields, selects, checkboxes
and radios. Put checkboxes and radios inside their label to line them up:

```html
<label><input type="checkbox"> Remember me</label>
```

Classes are only needed where HTML alone isn't enough:

- `.button` makes a link look like a button.
- `.layout` centers the page content.
- `.grid` and `.table-scroll`, see [Utilities](#utilities).

## Overriding

All of princss sits in the cascade layer `princss`. Your own styles outside a
layer always win, whatever their selector or load order:

```css
button {
  border-radius: 0;
}
```

Colors, fonts, font size, line height, spacing, corners and the page width
are custom properties, see
[Colors](#colors) and [Other custom properties](#other-custom-properties).
Set `--radius` or `--radius-button` to `0` for square corners.

If you use cascade layers yourself, name princss first so your layers win:

```css
@layer princss, app;
```

## Colors

Colors are custom properties in `src/css/variables.css`. Each one uses
`light-dark()`, so it follows the user's system setting:

| Property               | Light     | Dark      | Used for                                   |
| ---------------------- | --------- | --------- | ------------------------------------------ |
| `--color-primary`      | `#BF406A` | `#ED82A6` | Links, buttons, focus ring, field focus    |
| `--color-secondary`    | `#7A43B1` | `#AF86EA` | `mark`, `blockquote`, `kbd`, reset buttons |
| `--color-bg`           | `#FFF2F6` | `#221D21` | Page background                            |
| `--color-text`         | `#303841` | `#E6E8EB` | Text, borders of fields and tables         |
| `--color-on-primary`   | `#FFFFFF` | `#221D21` | Text on the primary color                  |
| `--color-on-secondary` | `#FFFFFF` | `#221D21` | Text on the secondary color                |
| `--color-link`         | primary   | primary   | Links                                      |
| `--color-focus`        | primary   | primary   | Keyboard focus ring                        |

All text colors meet WCAG AA contrast (at least 4.5:1) in both modes.

To force one scheme, set `color-scheme` on `:root` or on any element:

```css
:root {
  color-scheme: dark;
}
```

To use your own colors, override the properties after princss:

```css
:root {
  --color-primary: light-dark(#7048E8, #B197FC);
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

## Breakpoints

Styles are mobile first. princss uses two breakpoints as plain range media
queries in `rem`:

| Name   | Media query                | Pixels |
| ------ | -------------------------- | ------ |
| Medium | `@media (width >= 48rem)`  | 768    |
| Large  | `@media (width >= 64rem)`  | 1024   |

Custom properties can't be used in media queries, so copy these values into
your own queries. Where possible, prefer layouts that adapt without a
breakpoint, like `.grid`.

## Utilities

- `.grid` places items in as many columns as fit. Their minimum width is
  `--grid-min` (default `15rem`); set it on `:root`, a parent or the grid.
- `.table-scroll` lets wide tables scroll sideways.
- `.text-start`, `.text-center`, `.text-end` align text.
- `.truncate` cuts text off after one line with an ellipsis.
- `.visually-hidden` hides content visually but keeps it for screen readers.

## Demo

See the [demo page and styleguide](https://princss.manuelseemann.de/).
Its source is `index.html`, its own styles live in `demo/demo.css` and are
not part of princss.

## Development

Requirements: Node.js 22 (see `.nvmrc`). Install the dependencies first:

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
