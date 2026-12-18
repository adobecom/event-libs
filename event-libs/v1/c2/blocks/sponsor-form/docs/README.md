# sponsor-form

The sponsorship interest form, posting to the same systems as the summit.adobe.com become-a-sponsor page. First used on the Adobe Summit become-a-sponsor page.

## Authoring

| Row | Content |
|---|---|
| Intro (optional, first row) | One cell: heading and text shown above the form |
| `endpoint` | The sponsor lead action URL (Adobe I/O Runtime) |
| `event-host` | The event key the action expects, and echoes back on success |
| `subscription` | Optional. The mailing list for visitors who opt in to sponsorship emails |
| `redirect` | The thank-you page path |
| `consent` | The consent text under the opt-in question (links allowed) |
| `error` | Optional. The message when the submission fails |

## Options

- `panel`: the form sits in a light grey panel with rounded corners, as on the summit.adobe.com become-a-sponsor page (`Sponsor Form (panel)`).
- In a `two-up` section (the form beside other content) the form shows one field per row, a left-aligned intro and 32px of room beside the next column.

## Fields

First name, last name, title, email, phone, company name, company type, area of expertise (only for Agency, Hardware, Independent Software, Lifestyles and Technology Software & Services, with options per type), how you learned about Adobe Summit, referral name, and the email opt-in (yes / no). Required fields and messages match the source form. A hidden honeypot field blocks bot submissions.

## Submitting

1. If the visitor opts in, the email goes to the Adobe subscription API with the `subscription` name, the consent text and the page URL. A failure doesn't stop the lead, as on the source. The API only accepts calls from summit.adobe.com.
2. The answers go to `endpoint` (form-encoded, the source field names). When the response echoes `event-host`, the visitor goes to `redirect`; otherwise the `error` message shows.

## Previews

On aem.page, aem.live, hlx.page, hlx.live and localhost the form validates and goes to `redirect` without sending or logging personal information. Add `?sponsor-form=live` only when intentionally testing live submission. Live submission requires `endpoint`, `event-host`, and `redirect`; without them it sends nothing and displays the submission error.
