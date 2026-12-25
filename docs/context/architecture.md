# Architecture

One source, three outputs. See [AGENTS.md](../../AGENTS.md) for commands and
rules.

## Source

- `src/index.css`: entry point. Imports every file in `src/css/` into the
  layer `princss` and carries the license banner.
- `src/css/variables.css`: all custom properties. Load first; every other
  file uses them.
- `src/css/*.css`: one file per area (base, typography, form, button,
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
the demo (header, hero, navigation, theme switch) and is not part of the
package. The theme switch works with `:has()` on radio buttons; a small inline
script at the end of `index.html` only remembers the choice and updates
`theme-color`. The same script fills the code block of every
`.demo-example` from the HTML in its `.demo-example-preview`, so examples
are written once. `public/` holds the drawings and `icons.svg`, the icons of
the sections and controls. It also holds `favicon.svg`,
`apple-touch-icon.png` and `og.png`, the image for link previews. The two PNG
files and `midnight.mp4` are rendered from the drawings by hand, not by the
build.

The "Strike midnight" button shows the examples without princss: the script
toggles a class, and `demo/demo.css` puts `all: revert` on everything inside
`.demo-example-preview`. The rest of the page keeps its look.

## CI and release

- `.github/workflows/ci.yml`: on every pull request: `npm ci`, lint,
  `build:css`, `build` and `npm test` (`test/demo.js` opens the built
  demo in Chrome, Firefox and WebKit, `test/package.js` reads the files in
  `dist/`). Its job `build` is the required status check for `master`.
- `.github/workflows/deploy.yml`: on every push to `master`: builds `site/`
  and deploys it to GitHub Pages.
- `.github/workflows/release.yml`: on a pushed tag `v*`, checks that
  the tag matches the version in `package.json`, builds `dist/` and creates
  a GitHub release with both CSS files.
- `.github/dependabot.yml`: monthly grouped updates for npm and GitHub
  Actions.
