# Adobe Summit migration POC

Proof of concept: migrate summit.adobe.com (AEM Sites) into Document Authoring (DA) on Edge Delivery with an agentic AI app, without hand-authoring.

- **Content:** `adobecom/da-events`, DA folder [`/drafts/ema-poc/`](https://da.live/#/adobecom/da-events/drafts/ema-poc). A copy is in `adobecom/da-bacom` under `/drafts/summit-na/`.
- **Code:** this repo (`adobecom/event-libs`), branch `ema-poc`, draft PR #622.
- **Preview:** add `?eventlibs=ema-poc`, e.g. https://main--da-events--adobecom.aem.page/drafts/ema-poc/na/hotels?eventlibs=ema-poc

## Rules

1. Content goes only under `/drafts/ema-poc/`, at `/drafts/ema-poc` + source path (`/na/hotels/` → `/drafts/ema-poc/na/hotels`).
2. Reuse blocks in this order: Milo, then event-libs. Prefer default content (headings, text, images, links).
3. Build a new block only when nothing fits: C2 code in `event-libs/v1/c2/blocks/`, registered in `EVENT_BLOCKS_C2`.
4. Give blocks and styles generic names that say what they do (`faq-panel`, not `summit-faq`), and check they don't clash with a Milo block.
5. No block code in `da-events`; nothing for the POC is committed there.
6. Push only to `ema-poc`. Never push to `dev`, `stage` or `main`.
7. Upload to DA or preview only when asked; never publish live.
8. Keep import scripts and other migration tooling out of git.

## Files

| File | What's in it |
|---|---|
| [authoring.md](authoring.md) | How the migration was done, and how to edit the pages |
| [blocks.md](blocks.md) | Which block or style each page pattern uses, and what's still missing |
| [content.md](content.md) | Content conventions (links, images, metadata, videos, fragments) |
| [design.md](design.md) | Where the styling comes from |
| [source-site.md](source-site.md) | Source pages, destination paths, redirects, the bacom copy |
| [decisions.md](decisions.md) | Agreed conventions and why |

Block and style reference (generic): `event-libs/v1/c2/blocks/<name>/docs/README.md` and [`docs/c2-opt-in-styles.md`](../c2-opt-in-styles.md).
