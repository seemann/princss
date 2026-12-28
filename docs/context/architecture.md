# Architecture

One source, three outputs. See [AGENTS.md](../../AGENTS.md) for commands and
rules.

## Source

- `src/index.css`: entry point. Imports every file in `src/css/` into the
  layer `princss` and carries the license banner.
- `src/css/variables.css`: all custom properties. Load first; every other
  file uses them.
- `src/css/*.css`: one file per area (base, typography, form, button, focus,
  layout, table, media, utilities). Order of the imports in `src/index.css`
  is the cascade order inside the layer.

## Outputs

| Output                                      | Config                    | Used by                         |
| ------------------------------------------- | ------------------------- | ------------------------------- |
| `dist/princss.css`, `dist/princss.min.css`  | `vite.package.config.js`  | npm package, CDNs, releases     |
| `site/` (demo page)                         | `vite.config.js`          | GitHub Pages                    |

Both folders are build output and ignored by git.

- `npm run build:css` runs `vite.package.config.js` twice: once readable,
  once with `--mode min`. `prepack` runs it, so `npm publish` always ships a
  fresh build. `package.json` `files` limits the package to these two files.
- `npm run build` builds `index.html` with `src/index.css`, `demo/demo.css`
  and `public/` into `site/`, with relative paths (`base: './'`).

## Demo

`index.html` is the demo and styleguide. It links `src/index.css` directly,
so `npm start` shows changes without a build. `demo/demo.css` styles only
the demo (header, book, contents, chapters, theme switch) and is not part of
the package. The theme switch works with `:has()` on radio buttons; a small
inline script at the end of `index.html` only remembers the choice and updates
`theme-color`. The same script fills the code block of every
`.demo-example` from the HTML in its `.demo-example-preview`, so examples
are written once. The code sits in a closed `details` below the example. CSS
counts the pages below the examples; the numbers in the contents are written
into `index.html`.

`public/` holds the pictures, the icons of the chapters and controls
(`icons.svg`), the video, `favicon.svg`, `apple-touch-icon.png` and `og.png`,
the image for link previews. All of them are drawn by
`node demo/drawings/draw.mjs` from the shapes in `demo/drawings/motifs.js`. Run
it by hand after a change, the build doesn't. It needs Chrome, ffmpeg and, for
the name in `og.png`, a Palatino such as P052 (`fonts-urw-base35` on Debian).

The "Strike midnight" buttons show the examples without princss: the script
toggles a class, and `demo/demo.css` puts `all: revert` on everything inside
`.demo-example-preview`. The rest of the page keeps its look.

## Tests

| File              | Checks                                                              |
| ----------------- | ------------------------------------------------------------------- |
| `test/princss.js` | `dist/princss.min.css` on `test/elements.html`, without other styles |
| `test/package.js` | the files in `dist/` as text                                        |
| `test/demo.js`    | the built demo in `site/`                                           |

`test/browsers.js` starts Chrome, Firefox and WebKit for `princss.js` and
`demo.js` and holds the checks both pages share: axe, 375px and a complete set
of elements. The files run one after the other (`--test-concurrency=1`),
because six browsers at once need too much memory.

## CI and release

- `.github/workflows/ci.yml`: on every pull request: `npm ci`, lint,
  `build:css`, `build` and `npm test`, see "Tests"
  above. Its job `build` is the required status check for `master`.
- `.github/workflows/deploy.yml`: on every push to `master`: builds `site/`
  and deploys it to GitHub Pages.
- `.github/workflows/release.yml`: on a pushed tag `v*`, checks that
  the tag matches the version in `package.json`, builds `dist/` and creates
  a GitHub release with both CSS files.
- `.github/dependabot.yml`: monthly grouped updates for npm and GitHub
  Actions.
