# Adobe Summit migration POC

Proof of concept: migrate summit.adobe.com (AEM Sites) into Document Authoring (DA) on Edge Delivery with an agentic AI app, without hand-authoring.

- **Content:** `adobecom/da-events`, DA folder [`/drafts/summit-na/`](https://da.live/#/adobecom/da-events/drafts/summit-na) (second round, on Milo C2 tokens). The first round is in `/drafts/ema-poc/`; a copy of it is in `adobecom/da-bacom` under `/drafts/summit-na/`.
- **Code:**
  - this repo (`adobecom/event-libs`), branch `summit-na` (first round: `ema-poc`, draft PR #622)
  - Milo branch `summit-na` for the block variants
- **Preview:** add `?eventlibs=summit-na&milolibs=summit-na`, e.g. https://main--da-events--adobecom.aem.page/drafts/summit-na/hotels?eventlibs=summit-na&milolibs=summit-na

## Rules

1. Content goes only under `/drafts/summit-na/`, with the source `/na` folder as its root (`/na/hotels/` → `/drafts/summit-na/hotels`).
2. Reuse blocks in this order: Milo, then event-libs. Prefer default content (headings, text, images, links).
3. Build a new block only when nothing fits: C2 code in `event-libs/v1/c2/blocks/`, registered in `EVENT_BLOCKS_C2`.
4. Give blocks and styles generic names that say what they do (`faq-panel`, not `summit-faq`), and check they don't clash with a Milo block.
5. Follow the Milo C2 typography and spacing tokens; don't override them to match a page pixel by pixel. A new visual behaviour on a Milo block becomes a Milo block variant (Milo branch), not event-libs CSS.
6. No block code in `da-events`; nothing for the POC is committed there.
7. Push only to the POC branches (`summit-na`, `ema-poc`). Never push to `dev`, `stage` or `main`.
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

Block and style reference (generic): `event-libs/v1/c2/blocks/<name>/docs/README.md` and [`docs/c2-opt-in-styles.md`](../c2-opt-in-styles.md) (Milo variants).
