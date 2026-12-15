# faq-panel

A grey FAQ panel. Category rows open to their questions and start closed. Use it when Milo C2 `faq` doesn't fit: that block always opens its first item and has no categories.

## Authoring

| Row | Content |
|---|---|
| Title (optional, first row) | `h2` |
| Category | Cell 1: `h3` category. Cell 2: `h4` questions, each followed by its answer |
| Group heading | One cell with only an `h3` (e.g. "Morning sessions"). The rows after it form a group |
| Open card | One cell of `h4` questions and answers, shown open |

- An answer is everything up to the next `h4`: paragraphs, lists or links.
- Text in a category before its first `h4` is shown as the category's intro.

## Options

| Option | Effect |
|---|---|
| `plain` | No grey panel: grey rows with a +/× icon, at most 1044px wide |
| `nested` | Each question is its own closed row inside its category |
| `courses` | Each row is a course. Titles use the display font, and **bold** / *italic* links become buttons |
| `ids-<prefix>` | Row ids start with `<prefix>-`, e.g. `ids-full-day` gives `#full-day-<course-title>` (the source preconference ids) |

Built on native `<details>`, so it works with the keyboard and screen readers. First used on the Adobe Summit FAQ, certification and preconference pages.

## Deep links

- Every category and question has an id. An id authored on the heading is kept; otherwise the id is the text in lowercase, with every run of other characters turned into one `-`.
- A link to `page#id` opens that row, and the category around a question, then scrolls the row into view below the navigation. The same happens when the hash changes on the page.
- Opening a category puts its id in the address bar, so the open row can be shared.
- `courses`: an opened course scrolls to the top of the screen. With reduced motion the scroll is instant.

## Row states

Grey hover (`#e9e9e9`), a 2px blue focus ring, and square bottom corners on an open row's trigger. Rows open and close over 350ms in Chromium browsers (`::details-content`); other browsers, and visitors who prefer reduced motion, see them open instantly.

## Scroll entry

Each visible row (a category or a card) gets Milo's `parallax-move-up` and `parallax-opacity` classes, like Milo's own C2 `faq` block: it rises and fades in as it scrolls into view. Milo's C2 styles run the animation and skip it when the visitor prefers reduced motion. Questions inside a category are not animated on their own.
