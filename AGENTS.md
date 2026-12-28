# AGENTS.md

Instructions for every coding agent working in this repository (Claude Code,
Cursor, Copilot, Codex and others). `CLAUDE.md` only imports this file, so
edit this one.

Read on demand:

- [docs/context/decisions.md](docs/context/decisions.md): the why behind the
  rules below. Read it before you change a rule, the tooling or the look.
- [docs/context/architecture.md](docs/context/architecture.md): how one
  source becomes the npm package, the release files and the demo. Read it
  before you change a build config or a workflow.

## Project context

princss is a classless CSS starting point: plain HTML elements get a simple,
good-looking default style, for quick and simple projects. It is published on
npm as `@seemann/princss` and served by CDNs from there. The demo and
styleguide is `index.html`, deployed to https://princss.manuelseemann.de/
by `.github/workflows/deploy.yml` on every push to `master`.

Never remove:

- the `layer(princss)` on every import in `src/index.css`,
- the `/*! … */` license banner at the top of `src/index.css` (it survives
  minification).

## Working agreements

- The maintainer decides the look (colors, sizes, spacing), new elements or
  features, version numbers, merges and releases. Propose larger changes as a
  plan first and go through them step by step.
- Without asking you may: create a branch, edit files, run the commands
  below, open a pull request when asked to.
- Never run `npm publish`, push tags or merge. Ask the maintainer instead.
- If a rule blocks the task, don't work around it silently: name the rule and
  the reason and ask. When a rule changes, update `AGENTS.md` and
  `docs/context/` in the same change.

## Stack and commands

Plain CSS in `src/`, Vite for the demo and the bundle, Stylelint. Node.js
version: see `.nvmrc`. Install with `npm ci`.

| Task                                    | Command                |
| --------------------------------------- | ---------------------- |
| Demo with reload                        | `npm start`            |
| Lint the CSS                            | `npm run lint`         |
| Fix lint errors that can be fixed       | `npm run lint:fix`     |
| Build `dist/princss.css` and `.min.css` | `npm run build:css`    |
| Build the demo into `site/`             | `npm run build`        |
| Serve the built demo                    | `npm run preview`      |
| Run all tests                           | `npm test`             |
| Test princss and the package files      | `npm run test:princss` |
| Test the built demo                     | `npm run test:demo`    |

`test:princss` needs a fresh `npm run build:css`, `test:demo` a fresh
`npm run build`. Both need an installed Chrome, and Firefox and WebKit from
`npx playwright-core install firefox webkit`. CI (`.github/workflows/ci.yml`)
runs on every pull request: lint, `build:css`, `build` and the tests.

## Rules for tests

- Before each step of a change, think about what could break and which tests
  make sense. Write those tests first and see them fail, then make the change.
- Every fixed bug gets a test that fails without the fix.
- Every rule in this file that a machine can check is checked in CI, by
  Stylelint or by `npm test`.
- What princss does is tested in `test/princss.js`, with `dist/princss.min.css`
  on the plain page `test/elements.html`. What only the demo page does is
  tested in `test/demo.js`. A test of princss never depends on the demo.
- Every element, class and input type princss styles is in
  `test/elements.html` and in an example of the demo. Both files run in
  Chrome, Firefox and WebKit.
- Tests check behavior and rules, not taste that only the demo has, like how
  many font sizes it uses.
- When something can't be tested automatically, like a real iPhone, the pull
  request says what to check by hand.
- Only the maintainer decides about exceptions: skipping a test or not
  writing one.

## Rules for the long run

The code should get better with every change, not worse:

- Aim for the simplest code after the change, not for the smallest change. Fix
  the cause where it is defined instead of adding an exception next to it.
- If the code makes a change hard, tidy it up first, in a separate commit that
  doesn't change the look.
- Before the same value or selector is written a third time, bring it together,
  or say in a comment why that doesn't work.
- Custom properties, classes and the elements princss styles are a promise to
  the pages that use it. Add one only for a real need. Removing or renaming one
  is a major version.
- Before you are done, read the whole files you changed, not only the diff, and
  remove what the change made unnecessary. Tell the maintainer in one sentence
  what got simpler and what got more complicated. Name problems outside of the
  task, but don't fix them along the way.
- `dist/princss.min.css` stays below 5 KB with gzip. Only the maintainer raises
  the limit.

## Rules for the code

Stylelint (`stylelint.config.js`) enforces formatting, alphabetical property
order, selector specificity order, logical properties and the two breakpoints.
The rules in full:

- Plain CSS only, no transformation: no PostCSS plugins, no browserslist, no
  `@custom-media`, no preprocessor. Keep `cssTarget: 'esnext'` in both Vite
  configs.
- No runtime dependencies. Dev dependencies only when they clearly pay off.
- Style elements, not classes. Add a class only when an element can't carry
  the style (see `.layout`, `.grid`, `.table-scroll`, `.button` and the
  utilities in `src/css/utilities.css`).
- Don't write rules that only repeat browser defaults. Every rule needs a
  visible effect.
- Make values themeable through the custom properties in
  `src/css/variables.css` (`--space`, `--radius`, `--font-size`, …). Spacing
  is a multiple of `--space`; spacing that belongs to text uses `em`.
- No fixed pixels for sizes and spacing, they follow the custom properties.
  Pixels are only for thin lines, the focus ring, shadows and the small gaps
  that belong to them.
- What you read is set in `--font-body`, headings and table titles (`caption`)
  in `--font-heading`, what you use (buttons, fields, labels) and the tables
  themselves in `--font-interface` at `--font-size-interface`. Rules use these, never `--font-serif` or
  `--font-sans`, which only name the two fonts.
- Elements inside of a text, except links, set both text and background color or
  neither, so they stay readable on every ground.
- Line heights are factors without a unit, never lengths, so they grow with the
  font size of the text inside.
- Use logical properties (`margin-block`, `padding-inline`, `inset-inline`)
  so right-to-left works.
- Colors use `light-dark()`. Text colors must reach WCAG AA (4.5:1) in light
  and dark mode.
- Select: `appearance: base-select` with `::picker-icon` drawn by
  `clip-path`; without support (Firefox) the parent of the select draws the
  same arrow in `::after`. Never draw the arrow with a gradient or a
  background image. The only one a select has is a soft gradient like
  the buttons, in Firefox an inner shadow, because the open list takes over the
  background.
- Fields (text, date, select, textarea) show the focus ring on every focus
  (`:focus-within`); buttons, checkboxes, radios and links on
  `:focus-visible`. The ring is one line in `--color-focus` with the same
  width, gap and corners on all of them, see `src/css/focus.css`. It changes
  nothing else: no ground, text color or shadow.
- All buttons are one family: text, border and tint come from
  `--color-button`, submit is filled with it. Buttons and fields must not look
  alike: buttons are tinted and raised, fields plain and pressed in. Dropdowns
  are plain and raised.
- Shadows come from the four properties `--shadow-raised` (lies on the paper),
  `--shadow-sunken` (pressed into it), `--shadow-pressed` (a button while it is
  pressed) and `--shadow-floating` (above the page). No rule mixes a shadow of
  its own.
- Nested corners: inner radius = outer radius minus the distance between them.
  Buttons and fields are one line of text plus `--space` high.
- `:hover` styles go inside `@media (hover: hover)`.
- Comment the why, and the pixel value next to rem values (`/* 16px */`), as
  the existing files do.
- Media queries use the two breakpoints `(width >= 48rem)` and
  `(width >= 64rem)`, written out, because custom properties don't work in
  media queries.

## Commits and pull requests

- Commits an agent makes for the maintainer: author and committer
  `Manuel Seemann <265428+seemann@users.noreply.github.com>`, never the
  agent's identity. Contributions from other people keep their own authors.
- No agent attribution: no `Co-Authored-By` or `Assisted-by` trailers for
  agents, no session links, no "Generated with …" lines, neither in commits
  nor in pull request descriptions. Human co-authors are fine.
- Branch names without a tool prefix such as `claude/`.
- Commit messages, pull request titles and descriptions in English.
- `master` is protected: pull requests only, squash merge only, CI must pass.
  The pull request title becomes the commit message, so make it a clear
  sentence in the imperative ("Add dialog styles").

## Recipes

### Style a new element

1. Add the rules to the matching file in `src/css/`, or create a new file and
   import it in `src/index.css` with `layer(princss)`.
2. Show the element in its section of `index.html`, inside a
   `.demo-example-preview`. Its code block is filled from that HTML by the
   script in `index.html`, so don't write the code twice. Every example is a
   page: update the page numbers and parts in the contents. Demo-only styles
   go in `demo/demo.css`, never in `src/`. Add it to `test/elements.html`, too.
3. Update the matching item under "Elements" in `README.md`; it uses the same
   sentences as the demo section intro.
4. Look at it in light and dark mode, on a narrow screen (375px) and in
   Chrome, Firefox and Safari: the tests don't judge the look. Ask the
   maintainer to check a real iPhone when you change form controls.

### Add or change a custom property

1. Define it in `src/css/variables.css` with a comment.
2. Add it to the table under "Colors" or "Other custom properties" in
   `README.md`.
3. For a color: check the contrast in both modes (4.5:1 for text).

### Prepare a release

1. Look at the files that changed most since the last release and propose at
   most three improvements of their structure. The maintainer picks. Each
   becomes a pull request of its own that doesn't change the look, checked with
   screenshots before and after.
2. Bump `version` in `package.json` and `package-lock.json` in a pull
   request (semver: changes that existing pages have to adapt to are major,
   new elements or properties are minor, fixes are patch).
3. For a new major version, also change it in the CDN links in `README.md` and
   `index.html` and rewrite "Upgrade from" in `README.md`.
4. After the merge, ask the maintainer to run `npm publish` and push the tag
   `v<version>`. The tag triggers `.github/workflows/release.yml`.

## Done means

- `npm run lint`, `npm run build:css`, `npm run build` and `npm test` pass.
- Demo (`index.html`) and `README.md` show the change.
- `AGENTS.md` and `docs/context/` still match the code.
