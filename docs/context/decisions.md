# Decisions

Why princss works the way it does. The rules themselves are in
[AGENTS.md](../../AGENTS.md); this file explains them. Entries are in the
order they were made, newest last. When a decision changes, edit its entry
and say what it replaced.

## Plain CSS without transformation (#1)

**Why:** princss is meant to stay small and simple, and so is its tooling.
Vite only bundles the imports and minifies. With its default target the
minifier rewrites modern CSS, e.g. `light-dark()` into a custom property hack
and `:dir()` into `:lang()`, so both Vite configs set `cssTarget: 'esnext'`.
Browserslist, `@custom-media` and other PostCSS steps are left out on
purpose.
**Trade-off:** Older browsers get no fallbacks. Breakpoints are written out
in every media query instead of being named once.

## Everything in the cascade layer `princss` (#1)

**Why:** Styles outside a layer always win over layered ones, whatever their
selector or load order. Users can override princss without fighting
specificity.
**Exception:** `hidden`, see "`hidden` always hides" below.

## Colors with `light-dark()` (#1)

**Why:** Light and dark mode follow the system setting with one line per
color, and `color-scheme` on `:root` forces one scheme. A single element also
needs its own background and text color. Browser support for `light-dark()`
was judged good enough.
**Trade-off:** Browsers without `light-dark()` get no colors from princss.

## No rules that only repeat browser defaults

**Why:** Every rule should have a visible effect, so the file stays small and
each line can be explained. Values that users may want to change are custom
properties instead.

## Published as `@seemann/princss` (#3)

**Why:** npm refused the unscoped name `princss` as too similar to the
existing package `precss`.

## Both `princss.css` and `princss.min.css` in the package (#1)

**Why:** Using princss should be as common and simple as possible: a
readable file for reading and importing, a minified one for linking from a
CDN or downloading. The tag workflow attaches both to the GitHub release.

## Demo on its own subdomain (#2)

**Why:** The maintainer's GitHub user site has a custom domain, so project
pages would have appeared under it. The demo got its own subdomain,
`princss.manuelseemann.de`, instead.

## LF line endings for all files (#4)

**Why:** A build on Windows wrote CRLF line endings into the output.
`.gitattributes` checks out every text file with LF.

## Fields show every focus, buttons only `:focus-visible` (#6)

**Why:** Browsers disagree whether a click on a date field or a select counts
as keyboard use, so `:focus-visible` showed the ring in some browsers and
not in others. All fields now behave the same, with `:focus-within`, because
the calendar button inside a date field doesn't match `:focus` in Chrome.
Buttons, checkboxes, radios and links keep `:focus-visible`.

## Select arrow from `::picker-icon` and `clip-path` (#6)

**Why:** `appearance: base-select` lets the arrow be styled with plain CSS in
Chrome and Safari. Firefox doesn't support it yet, and its native arrow
sticks to the edge whatever the padding. So the parent of the select draws the
chevron in `::after`, placed on the select with anchor positioning. A wrapper
element would do the same, but everyone would have to write it.
**Trade-off:** This uses up the `::after` of the parent and works for one
select per parent. With several, Firefox keeps the native arrows. Both rules
can go once Firefox supports `base-select`.

## Checkboxes and radios at `1.25em` (#6)

**Why:** Browsers draw them at about 13px, which is fiddly to hit. `1.25em`
grows them with the text.

## Releases: version bump by pull request, publishing by the maintainer (#1)

**Why:** `npm publish` and tags need the maintainer's npm account and can't
be taken back once people install a version. Agents prepare the version
bump; the maintainer publishes and pushes the tag.

## No agent attribution in commits and pull requests

**Why:** `AGENTS.md` in the repository shows that agents help with this
project. The maintainer reviews and is responsible for every commit an agent
helps with, so attribution per commit adds nothing.
**Trade-off:** You can't see which commits an agent helped with.

## CI and deploy are separate workflows

**Why:** Pull requests only run `ci.yml`, so they no longer show skipped
deploy steps. `deploy.yml` runs only on pushes to `master`.
**Trade-off:** Deploy runs neither lint nor `build:css`. It relies on
`master` changing only through pull requests with green CI.

## The demo is a fairy tale book

**Why:** The texts already played with fairy tales, and the new look is made
of paper and ink. The page opens with a book: the title on the left, a real
form on the right. Below it the demo reads like the pages of that book, without
boxes around the chapters and examples, because frames in frames looked
restless. Everything stands in one column as wide as a line of text. Before,
text, examples and code started at three different edges, which looked uneven.
The contents list the chapters and their parts with page numbers. Every example
is a page. Chapters open with a light title in the middle; the text below starts at the
edge, because centered lines are hard to follow. Titles of examples are light
and italic, so nobody takes them for a part of the example. The HTML opens below
its example on demand, so the examples come first.
Tried and dropped: the code on the right or on alternating sides, a spread of an
open book for every chapter, and contents that stay in the margin.
The pictures are ink drawings with watercolor (before: flat vector drawings,
before that: emojis, which look different on every system). Quotes come from
the public domain (Grimm, Andersen, Perrault), so names from films stay out.
Only the frame of the page follows the drawings; the examples show princss
unchanged, so the demo promises nothing the package doesn't have.
The header is the running head of the book: one line, with a clock above the
fold that turns princss off. As a princss button it looked out of place, and a
ribbon, a bell and a watch hanging into the book looked stuck on.
Focus in the header is a stroke of the pen, a longer one than the stroke below
the chosen color scheme. The white plate of princss didn't fit the line; a
plain ring, corners, a double stroke and a circle were tried and dropped. It
starts as a hairline the ink runs into; only uncovering it looked dull.
**Trade-off:** The pictures are WebP files instead of small SVGs, because the
watercolor filters are slow and look different in every browser. The script
that draws them is in the repository. The page numbers in the contents are
written by hand, because CSS can't look them up; a test compares them with the
examples.

## axe checks the demo in CI

**Why:** The contrast rule (4.5:1) had no automatic check, so a changed color
could break it unnoticed. The demo shows every element. axe started in
Chrome only and now runs in three browsers, see "Fixed rules for tests" below.
**Trade-off:** axe doesn't see everything: hover and focus colors still need a
look by hand.

## `hidden` always hides

**Why:** Browsers hide `hidden` elements with a plain `display: none`, so
every element princss gives a `display`, like buttons and fields, stayed
visible. `!important` also covers a `display` set by the page itself, so the
attribute can be relied on. Pico, missing.css, Bootstrap and Tailwind do the
same.
**Trade-off:** Inside a layer, `!important` beats styles outside of it. This
is the only exception to "your own styles always win". To show an element,
remove the attribute.

## The test checks the page width at 375px

**Why:** Single elements, like date and file fields or hidden text in a wide
table, have pushed the page wider than a phone more than once. Nobody noticed
until they looked at a narrow screen.
**Trade-off:** It only finds what the demo shows.

## Fixed rules for tests

**Why:** Whether a change got a test depended on what the agent found
sensible at the time. The rules in `AGENTS.md` settle that, and exceptions are
up to the maintainer. princss promises the same result in Chrome, Firefox and
Safari, so the tests run in all three. They use `node --test`, which needs no
dependency.
**Trade-off:** CI downloads Firefox and WebKit on every run. WebKit on Linux is
close to Safari, but not the same: a real iPhone still needs a check by hand.

## princss and the demo are tested apart

**Why:** All tests used to open the demo. They checked princss mixed with
`demo.css`, not the file that goes to npm, and a new example in the demo could
break a test of princss. Now princss is tested on a plain page of its own. The
tests that only fixed the taste of the demo (how many font sizes, how far apart
chapters are, light or italic titles) are gone: they only failed when the taste changed.
**Trade-off:** A new element goes into two pages, the demo and
`test/elements.html`. A test tells when one is missing.

## Button variants without classes

**Why:** An app needs a main button and a warning button. `.button-primary`
and `.button-danger` would have been the start of a component library. HTML
already tells submit and reset buttons apart, so submit is filled with the
button color and reset uses the muted color. HTML has no type for "delete", so
princss only offers `--color-button` and leaves the class and the color to the
page.
**Trade-off:** Submit buttons on existing pages look different after the
update. A `button` without a `type` submits too, but is only tinted.

## Link, focus and button colors are defined on `:root`

**Why:** All custom properties stand with a value in `variables.css`, so
nobody overlooks them. Leaving these out and using
`var(--color-link, var(--color-primary))` in the rules was tried and dropped.
**Trade-off:** They keep the colors of the page. A part of the page with its
own base colors has to set them again.

## Checkbox labels stay a flexbox

**Why:** Flexbox lines up the box and the text with simple CSS and keeps
long text next to the box. Aligning the box inline with `vertical-align` and
margins was tried and dropped as too complicated.
**Trade-off:** A link or bold word in the text becomes a column of its own,
unless the whole text is wrapped in a `span`. The README and the demo say so.

## Four base colors, everything else is mixed

**Why:** The new look should feel like a book: paper, ink, apple red and
brown instead of pink and violet. princss must stay easy to adapt, so only
background, text, primary and secondary are fixed values. Surface, border,
line and muted are mixed from background and text, so a page with its own
base colors looks right without changing more.
**Trade-off:** `--color-button` no longer follows the primary color. Buttons
use the secondary color, so the primary color stands out where it marks
something.

## Text in a book face, controls in the system font

**Why:** A book is recognized by its text, so with a serif only in the
headings (before) the page still looked like an app. Now everything you read
is set in a book face from the device, without loading a font. The list names
faces of the same kind on macOS, iOS, Windows, Linux and Android, so pages
look related, not identical. What you use (buttons, fields, labels) and tables
stay in the system font: it is easier to read when small and looks at home on
every device. The `caption` of a table is its title, so it is set like one.
Book faces look smaller, so text is 18px and controls are 16px.
The ratios between headings became a bit smaller in return, so headings kept
about their size. As with the colors, `--font-serif` and `--font-sans` name
the fonts, `--font-body`, `--font-heading` and `--font-interface` say where
they are used. The last one is not called `controls`, because it covers
tables, too.
**Trade-off:** Setting only `--font-body` no longer changes buttons and
fields. Small apps with little text get the book face, too, until they set it.

## The line length is in `em`, not in `ch`

**Why:** `65ch` was meant to be about 65 characters, but `ch` is the width of
a zero and most letters are narrower: with a system font it became more than
80. `30em` is about 65 characters in a serif and in a sans.

## Spacing is computed from `--space` where it is used

**Why:** Named steps like `--space-s` on `:root` were tried and dropped. They
would be computed there once, so `--space` on a part of the page would no
longer change its spacing. `calc(var(--space) / 2)` in the rules does.
**Trade-off:** The multiples are written out in every rule: a quarter, a
half, one or two times `--space`.

## Line heights are factors, two font weights

**Why:** princss reacts to changed properties and font sizes, so line heights
are factors without a unit. Rounded to a quarter of `--space` (before), they
became fixed lengths: larger text inside of a paragraph or list inherited them
and overlapped, and with `--space: 0px` text had no height at all. Inline code
doesn't stretch its line, so text keeps an even rhythm. Emphasis uses the
weight 600 everywhere; 500 looks like normal text in fonts without that weight,
such as Segoe UI on Windows. `b` and `strong` stay bold.

## Headings are not bold

**Why:** In a printed book size and space set a heading apart, not weight. So
h1 to h6 and `legend` have the weight of the text (400), and a bold word in
them stands out. Small titles that have no size of their own (`summary`,
`caption`, `dt`, `th`, `label`) stay at 600.
**Trade-off:** h6 is as large as text, so only the space around it shows that it
is a heading.

## Controls lie on the paper, the page stays flat

**Why:** What you can use should stand out a little from what you read.
Buttons get light on the upper edge, a gradient, a soft shadow and a fine line
inside, fields a shadow inwards. On dark paper a shadow is hardly visible, so
there the light and the gradient do most of the work. Everything else is flat paper. `--color-shadow:
transparent` takes shadows and gradients away.

## Four shadows, named after their purpose

**Why:** The shadow color was mixed in nine strengths (3 to 80%), and nobody
could tell which one belonged to what. Now each purpose has one property: raised,
sunken, pressed and floating, with 25 or 50% of `--color-shadow`. The gradients
of buttons and dropdowns are no shadows and keep their own values. A pressed
button has one shadow for light and dark buttons, so it is also easier to see on
touch screens, where the colors of hover are missing.
**Trade-off:** The properties are computed on `:root`. A part of the page with its
own `--color-shadow` has to set them again, like `--color-button`.

## Buttons are tinted, fields are plain

**Why:** Buttons and fields had the same ground, border, line and height. Next
to each other, as in a search form, they were hard to tell apart. Now two
things differ: buttons are tinted and lie on the paper, fields are plain and
pressed into it, without the fine line. Dropdowns are opened, not typed into,
so they are plain like fields but lie on the paper. Thin lines look weaker in
the dark, so the borders and grounds of fields differ more from the page there.

## All buttons are one family

**Why:** Ink buttons with a tint of the primary color next to a brown submit
button looked like parts of two designs. Now a button has one color in two
strengths: submit is filled with it, on the others text, border and tint come
from it. A button with its own `--color-button`, like a red one, gets a
matching tint without more CSS. The lightness of the tint is fixed
(`oklch(from …)`), because mixing the color into the surface looked gray.
**Trade-off:** The text needs about 6:1 to the page in light and 9.5:1 in dark
mode to reach 4.5:1 on the tint. The pink of 1.x doesn't, so the page has to
check its own `--color-button`.

## Focus is one line, the same everywhere

**Why:** It used to look like a bookplate, with a plate of paper behind the
element. On a dark area of a light page the plate made the light text
unreadable, because CSS can't ask for the color of the ground. A line of 2px
with a gap of 2px changes nothing inside of the element, so it works on every
ground. `--color-focus` is as bright as a middle gray, which is at least 3:1 on
light and on dark grounds, and also in the wrong color scheme.
**Rejected:** Paper in the color of the text or half transparent, brackets,
corners, a ribbon, a double line, a glow, embossing, sealing wax and an element
that grows as under a magnifier. Growing alone isn't visible enough, and wide
fields grow out of the page.
**Trade-off:** On grounds of a middle brightness the page has to set its own
`--color-focus`.

## Hovered buttons swap their colors, but not on touch screens

**Why:** Filling the button with its text color works with any `--color-button`
and keeps its contrast. On a touch screen a button would stay swapped after a
tap, so hover styles only apply where the pointer can hover. Pressed, a button
keeps the colors of hover and only sinks in. It used to go back to its normal
colors, from the time before the shadow, when that was the only sign of being
pressed; with the shadow the colors jumped too much.
**Exception:** Submit is already filled, so it turns to ink, in the dark to
white. Swapped, it would look like the normal button next to it; a slightly
darker brown was hardly visible.

## Checkboxes, radios, ranges and progress bars are drawn by princss

**Why:** `accent-color` only changes one color; the gray around it belongs to
the browser and doesn't fit the paper. Meters stay native, because their
colors carry meaning.
**Trade-off:** More CSS, and two copies of the rules for ranges, because
browsers drop selectors they don't know. A range doesn't fill the side it has
passed: Chrome and Safari offer no element for it. In high contrast mode the
browser's own controls come back, only progress bars stay drawn, in a system
color.

## Red is for links and states, code is ink

**Why:** Code used to be set in the primary color and looked like a link.
Now code, keys and highlighted text keep the text color; the primary color
marks what you can click and what is active.

## Elements inside of a text set both colors or neither

**Why:** `small` was muted and `mark` inherited its text color on a ground of its
own. On a filled button or a dark part of the page both were hard to read. An
exception for buttons was tried and dropped: it left dark parts as they were. Now
`small` is only smaller, and `mark` brings its text color like `code`. Links keep
their own color, because it shows what you can click.

## Quotes are indented, without a line

**Why:** A line at the side is a habit of the web. Books indent long quotes
and set them in italics, which works for one line and for several paragraphs.
The source goes into the `figcaption` of a `figure`, because HTML doesn't
want it inside the `blockquote`.

## The text of buttons is centered on its capital letters

**Why:** Fonts leave more room above the letters than below. With Segoe UI on
Windows the text sat about 1px too low. `text-box` cuts that room off, so the
text is centered in every font. Fields can't do it, browsers don't trim the
text inside of inputs.

## Details are a flat sheet with a plus

**Why:** Details open a piece of text, a dropdown selects a value. They
used to share ground, border, shadow, line and arrow with dropdowns and
couldn't be told apart. Now they are a flat sheet with a thin border, a title
in the book face and a plus that becomes a minus; the arrow belongs to
dropdowns. Tried and dropped: plain lines with the triangle of the browser,
which looked like text, and an arrow in front of the title. The plus is placed
on its own instead of with flexbox, so a link or bold word in a summary stays
in the text.

## Tables are set like in a book

**Why:** The text of the outer columns starts and ends where the page text
does, with strong lines around the header and above the footer.
**Trade-off:** Rows with a background color of their own need padding from the
page. Tables with a `rowspan` keep the padding, because the first cell of a
row can then sit in the second column.

## Dialogs are a stack of paper

**Why:** The sheets lie straight below each other. A stack moved sideways was
tried and dropped: at round corners the gap got wider and looked like a lip.

## Rules for the long run

**Why:** Agents solve one task at a time, and the shortest change is often a
copy or an exception. Each is reasonable alone, together they make the code
worse. With the look of 2.0.0 the minified file grew from 2.7 to 4.6 KB with
gzip without anyone watching it, and a cleanup at the end removed 95 lines
without changing the look. So agents tidy up with every change, a test limits
the size, and the structure gets a look before each release.
**Trade-off:** Size says little about quality, the limit only makes growth a
decision. There is no test for repeated code, because CSS needs some
repetition, for example for browsers that drop selectors they don't know.
