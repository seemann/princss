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
CDN or downloading.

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

**Why:** In one workflow, pull requests showed skipped deploy steps.
**Trade-off:** Deploy runs neither lint nor `build:css`. It relies on
`master` changing only through pull requests with green CI.

## The demo is a fairy tale book

**Why:** The texts play with fairy tales, and the look is made of paper and
ink. Below the open book the demo reads like its pages: one column as wide as
a line of text, without boxes, because frames in frames and text, examples and
code at three different edges looked restless. Titles of examples are light and
italic, so nobody takes them for a part of the example. The HTML opens on
demand, so the examples come first. Only the frame of the page follows the
drawings; the examples show princss unchanged, so the demo promises nothing the
package doesn't have. Quotes come from the public domain (Grimm, Andersen,
Perrault), so names from films stay out.
The header is the running head of the book: one line, with a clock above the
fold that turns princss off. Focus there is a stroke of the pen, because the
ring of princss didn't fit the line.
**Rejected:** Flat vector drawings and emojis, which look different on every
system. The code on the right or on alternating sides, a spread of an open book
for every chapter, and contents that stay in the margin. In the header a
princss button, a ribbon, a bell and a watch hanging into the book. For its
focus a plain ring, corners, a double stroke and a circle.
**Trade-off:** The pictures are WebP files instead of small SVGs, because the
watercolor filters are slow and look different in every browser. The page
numbers in the contents are written by hand, because CSS can't look them up; a
test compares them with the examples.

## `hidden` always hides

**Why:** Browsers hide `hidden` elements with a plain `display: none`, so
every element princss gives a `display`, like buttons and fields, stayed
visible. `!important` also covers a `display` set by the page itself, so the
attribute can be relied on. Pico, missing.css, Bootstrap and Tailwind do the
same.
**Trade-off:** Inside a layer, `!important` beats styles outside of it. This
is the only exception to "your own styles always win". To show an element,
remove the attribute.

## Fixed rules for tests

**Why:** Whether a change got a test depended on what the agent found
sensible at the time. The rules in `AGENTS.md` settle that. princss promises
the same result in Chrome, Firefox and Safari, so the tests run in all three.
They use `node --test`, which needs no dependency. axe checks the contrast
rule, and the width at 375px is tested because date fields, file fields and
hidden text in wide tables have pushed the page wider than a phone more than
once.
**Trade-off:** CI downloads Firefox and WebKit on every run. WebKit on Linux is
close to Safari, but not the same: a real iPhone still needs a check by hand.
The tests only find what the two test pages show.

## princss and the demo are tested apart

**Why:** Tests on the demo check princss mixed with `demo.css`, not the file
that goes to npm, and a new example could break a test of princss. So princss
has a plain page of its own.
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

**Why:** A book is recognized by its text: with a serif only in the headings
the page looked like an app. So everything you read is set in a book face from
the device, without loading a font. The list names faces of the same kind on
macOS, iOS, Windows, Linux and Android, so pages look related, not identical.
What you use (buttons, fields, labels) and tables stay in the system font: it
is easier to read when small and looks at home on every device. The `caption`
of a table is its title, so it is set like one. Book faces look smaller, so
text is 18px and controls are 16px. `--font-interface` is not called
`controls`, because it covers tables, too.
**Trade-off:** Setting only `--font-body` doesn't change buttons and fields.
Small apps with little text get the book face, too, until they set it.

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

**Why:** As lengths, line heights don't grow with larger text inside of a
paragraph or list, so it overlapped, and with `--space: 0px` text had no height
at all. Inline code doesn't stretch its line, so text keeps an even rhythm.
Emphasis uses the weight 600 everywhere; 500 looks like normal text in fonts
without that weight, such as Segoe UI on Windows. `b` and `strong` stay bold.

## Headings are not bold

**Why:** In a printed book size and space set a heading apart, not weight. So
h1 to h6 and `legend` have the weight of the text (400), and a bold word in
them stands out. Small titles that have no size of their own (`summary`,
`caption`, `dt`, `th`, `label`) stay at 600.
**Trade-off:** h6 is as large as text, so only the space around it shows that it
is a heading.

## Controls lie on the paper, the page stays flat

**Why:** What you can use should stand out a little from what you read. On dark
paper a shadow is hardly visible, so there the light on the upper edge and the
gradient do most of the work. `--color-shadow: transparent` takes shadows and
gradients away.

## Four shadows, named after their purpose

**Why:** With a mix of strengths in every rule nobody could tell which one
belonged to what. Now each purpose has one property. The gradients of buttons
and dropdowns are no shadows and keep their own values. A pressed button has one
shadow for light and dark buttons, so it is also easy to see on touch screens,
where the colors of hover are missing.
**Trade-off:** The properties are computed on `:root`. A part of the page with its
own `--color-shadow` has to set them again, like `--color-button`.

## Buttons are tinted, fields are plain

**Why:** With the same ground, border and height they were hard to tell apart
next to each other, as in a search form. So two things differ: the tint, and
raised or pressed in. Dropdowns are opened, not typed into, so they are plain
like fields but raised. Thin lines look weaker in the dark, so the borders and
grounds of fields differ more from the page there.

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

**Why:** A line of 2px with a gap of 2px changes nothing inside of the element,
so it works on every ground. A plate behind the element made light text on a
dark area of a light page unreadable, because CSS can't ask for the color of the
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
keeps the colors of hover and only sinks in; going back to its normal colors
jumped too much.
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

**Why:** Code in the primary color looked like a link. So code, keys and
highlighted text keep the text color; the primary color marks what you can
click and what is active.

## Elements inside of a text set both colors or neither

**Why:** On a filled button or a dark part of the page a muted `small` or a
`mark` with only a ground was hard to read. An exception for buttons was tried
and dropped: it left dark parts as they were. Links keep their own color,
because it shows what you can click.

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

**Why:** Details open a piece of text, a dropdown selects a value, so they must
not look alike. The arrow and the shadow belong to dropdowns. The plus is
placed on its own instead of with flexbox, so a link or bold word in a summary
stays in the text.
**Rejected:** Plain lines with the triangle of the browser, which looked like
text, and an arrow in front of the title.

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
worse: the look of 2.0.0 took the minified file from 2.7 to 4.6 KB with gzip
without anyone watching it, and a cleanup then removed 95 lines without changing
the look.
**Trade-off:** Size says little about quality, the limit only makes growth a
decision. There is no test for repeated code, because CSS needs some
repetition, for example for browsers that drop selectors they don't know.

## The README is the guide for AI agents, too

**Why:** Agents that build a page with princss should know its elements,
classes and custom properties. In a trial with 24 pages, every agent that found
princss in `node_modules` read the README by itself. With only the CDN link none
of three did, and one of them wrote fixed colors and spacing instead of using
the custom properties. With a comment above the link all three read it, with the
link in the banner two of three. So the CDN example and the banner link the
README on the CDN, in the same major version as the CSS.
**Rejected:** `llms.txt`, a skill and an MCP server, which have to be found or
set up first and would be a second guide to maintain. A block to copy into the
`AGENTS.md` of a project and a complete example page, which nobody needed.
**Trade-off:** The trial used one model and few runs. The banner no longer links
the repository, but the README does.
