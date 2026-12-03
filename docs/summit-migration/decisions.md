# Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-11-24 | Content only under da-events `/drafts/ema-poc/`, at the source path. | Drafts are the team's sandbox; keeps the source URL structure. |
| 2026-11-24 | Reuse Milo, then event-libs; new blocks only when nothing fits. | Matches how da-events loads blocks. |
| 2026-11-24 | Registration, sign-in and live sessions are out of scope. | They need event APIs and auth that the POC doesn't need. |
| 2026-11-26 | All pages use Milo C2 (`foundation: c2`). | Current Milo foundation; event-libs C2 blocks load only on C2 pages. |
| 2026-11-30 | Block code lives in event-libs (branch `ema-poc`), not da-events. | event-libs is the home for event blocks; da-events can load any branch. |
| 2026-12-02 | Copy everything to da-bacom `/drafts/summit-na/`. | Move the pages into the bacom project structure. |
| 2026-12-02 | bacom pages opt in with `with-event-libs \| true` and `milo-c2-styles \| true`. | bacom loads event-libs only on event pages by default (da-bacom PR #294 adds the opt-in). |
| 2026-12-03 | Migration notes live in event-libs `docs/summit-migration/`. | Nothing for the POC is committed in da-events. |
| 2026-12-03 | Generic names for blocks and styles: `summit-faq` → `faq-panel`, `summit-price-table` → `pricing-panel`, `summit-quote-mosaic` → `quote-mosaic`, `summit-split-hero` → `media-split-hero`, `summit-count-up` → `count-up`, `summit-grid` → `info-grid`, `summit-intro` → `page-intro`, `summit-pair` → `card-pair`. | event-libs serves every event, so names can't be tied to one. |
| 2026-12-03 | Docs name no specific AI product; they say "an agentic AI app". | Keep the docs tool-neutral. |
