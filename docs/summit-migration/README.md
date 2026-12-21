# Adobe Summit migration POC

Proof of concept: migrate summit.adobe.com (AEM Sites) into Document Authoring (DA) on Edge Delivery with an agentic AI app, without hand-authoring.

- **Content:** `adobecom/da-bacom-events`, DA folder [`/summit/`](https://da.live/#/adobecom/da-bacom-events/summit) (since 2026-12-17: the 12 in-scope pages, nav, footer and their fragments; previewed, not published). Akamai will send business.adobe.com/summit to these pages. The earlier copies stay for reference: `adobecom/da-bacom-events` `/drafts/summit/` (also the 3 out-of-scope pages and the media), `adobecom/da-events` `/drafts/summit-na/` (second round) and `/drafts/ema-poc/` (first round), and `adobecom/da-bacom` `/drafts/summit-na/`.
- **QE build:** Event-libs `summit-na` with stock Milo. Open the [Summit QE preview](https://main--da-bacom-events--adobecom.aem.page/summit/?eventlibs=summit-na) with AEM Sidekick signed in. Do not set `milolibs`.
- **Lean build:** Event-libs `summit-na-lean` with the two opt-in Milo variants from [adobecom/milo#7308](https://github.com/adobecom/milo/pull/7308). Preview with `?eventlibs=summit-na-lean&milolibs=summit-na`. Use this build for Milo contribution review, not QE.

## Rules

1. Content goes under `/summit/` in `adobecom/da-bacom-events`, with the source `/na` folder as its root (`/na/` → `/summit/`, `/na/hotels/` → `/summit/hotels`).
2. Reuse blocks in this order: Milo, then event-libs. Prefer default content (headings, text, images, links).
3. Build a new block only when nothing fits: C2 code in `event-libs/v1/c2/blocks/`, registered in `EVENT_BLOCKS_C2`.
4. Give blocks and styles generic names that say what they do (`faq-panel`, not `summit-faq`), and check they don't clash with a Milo block.
5. Use the same Event-libs C2 tokens as existing events. Keep Summit's opt-in block and section behavior in Event-libs for QE.
6. No block code in `da-events`; nothing for the POC is committed there.
7. Push only to the applicable POC branch (`summit-na`, `summit-na-lean`, `ema-poc`). Never push to `dev`, `stage` or `main`.
8. Upload to DA or preview only when asked; never publish live.
9. Keep import scripts and other migration tooling out of git.

## Files

| File | What's in it |
|---|---|
| [authoring.md](authoring.md) | How the migration was done, and how to edit the pages |
| [blocks.md](blocks.md) | Which block or style each page pattern uses, and what's still missing |
| [content.md](content.md) | Content conventions (links, images, metadata, videos, fragments) |
| [design.md](design.md) | Where the styling comes from |
| [source-site.md](source-site.md) | Source pages, destination paths, redirects, the bacom copy |
| [SUMMIT-FIX-STATUS.md](SUMMIT-FIX-STATUS.md) | Status of every row of the prototype review fix list (done, decided, or who it waits on) |

Block and style reference: [`docs/c2-opt-in-styles.md`](../c2-opt-in-styles.md).
