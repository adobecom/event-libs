# faq-panel

C2 FAQ panel: a grey panel with an optional title, then category rows that open to their questions and answers (closed by default), or one open card of questions. Categories use native `<details>` / `<summary>`, so keyboard and screen-reader support come for free. Use it when Milo C2 `faq` doesn't fit: that block always opens its first item and has no category level.

## Authoring

| FAQ Panel |  |
| --- | --- |
| `<h2>` panel title (optional, first row only) | |
| `<h3>` category | `<h4>` question, answer… `<h4>` question, answer… |
| `<h3>` group heading (one cell, heading only) | |
| `<h4>` question, answer… (one cell: an open card, no category) | |

- Questions are the `h4` headings; everything up to the next `h4` is the answer (paragraphs, lists, links).
- Content in a category before its first `h4` is the category intro (for example a description and a link).
- An `h3`-only row starts a group inside the panel (28px heading, groups 80px apart); the rows after it form that group's list.

## Options

| Option | Effect |
| --- | --- |
| `plain` | No panel or title: grey category rows with a +/× icon, centred, at most 1044px wide. |
| `nested` | Inside an open category, each `h4` is itself a closed row (for example exams inside a product). Category labels use the display font. |
| `courses` | Rows are courses: `h3` title, then description, details and a button. Titles use the display font; `em` / `strong` links become Milo buttons (outline / fill). |

## Behaviour

- All rows start closed; the chevron turns when its own row opens (nested rows turn independently).
- Panel, card and row padding are the block's own; spacing around the block comes from section metadata.

First built for the Adobe Summit migration POC (`/na/faq`, `/na/faq/online`, `/na/certifications`, `/na/preconference`).
