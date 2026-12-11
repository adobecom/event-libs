# Source site

- **Source:** https://summit.adobe.com (AEM Sites). Its sitemap has 30 URLs: 15 pages and 15 redirects.
- **Destination:** `/drafts/summit-na/`, with the source `/na` folder as its root: `/na` → `/drafts/summit-na/` (`index`), `/na/hotels/` → `/drafts/summit-na/hotels`.
- **First round:** `/drafts/ema-poc/` + source path (e.g. `/drafts/ema-poc/na/hotels`), with event-libs branch `ema-poc`.

## Pages

| Template | Pages |
|---|---|
| Info page | `/na/agenda`, `/na/hotels`, `/na/pricing`, `/na/sponsors`, `/na/summit-online` |
| Landing page | `/na`, `/na/attend`, `/na/certifications`, `/na/preconference`, `/na/speakers/online`, `/na/faq/online` |
| Logo directory | `/na/sponsors/online` |
| Form page | `/na/become-a-sponsor`, `/na/become-a-sponsor/thank-you` |
| FAQ page | `/na/faq` |

**Also in DA:**
- `gnav` and `footer`
- 3 speaker-grid fragments and 537 speaker-bio fragments (`fragments/`)
- 4 hero videos and 11 sponsor logos (`media/`)

All of it is previewed; nothing is published.

## Redirects (not migrated)

| Type | URLs | Target |
|---|---|---|
| Server 301 | `/na/agendas-by-role/` (+ `/email/`, `/media/`), `/na/email/`, `/na/nab/` | business.adobe.com Summit page |
| Client-side | `/`, `/na/ai-at-summit/` (+ `/email/`), `/na/certifications/media/`, `/na/mailing/`, `/na/media/`, `/na/preconference/media/`, `/na/sessions/`, `/na/speakers/`, `/na/sponsors/sponsorship/` | `/na/` |

Links to redirected pages stay absolute, except `/`, which points to `/drafts/summit-na/`.

## Copy in da-bacom

- **What:** everything was copied to `adobecom/da-bacom` under `/drafts/summit-na/` on 2026-12-02 and previewed there.
- **Paths:** `/na` → `/drafts/summit-na/`, and `/na/<page>` → `/drafts/summit-na/<page>`. Links were rewritten to match.
- **Metadata:** each page has `with-event-libs | true` and `milo-c2-styles | true` (needed by da-bacom PR #294).
- **Syncing:** none. da-events is the working copy; edits there don't reach bacom.

## Out of scope

Registration, sign-in, personalised schedules and live session data. These keep their links to summit.adobe.com.

## Copy in da-bacom-events

- **What:** the second round (`/drafts/summit-na/`) was copied to `adobecom/da-bacom-events` under `/drafts/summit/` on 2026-12-10 and previewed there: 557 documents and 15 media files.
- **Paths:** `/na` → `/drafts/summit/`, `/na/<page>` → `/drafts/summit/<page>`. Links, videos and logos point to this site.
- **Preview:** `https://main--da-bacom-events--adobecom.aem.page/drafts/summit/<page>?eventlibs=summit-na&milolibs=summit-na`. The site loads event-libs C2 blocks like da-events; no extra metadata is needed.

