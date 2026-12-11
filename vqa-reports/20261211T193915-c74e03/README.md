# Forge VQA export — C2 spacing audit: Run 12/11/2026, 12:39:15 PM

- Schema: `forge-vqa/export@1`
- Generated: 2026-12-11T19:48:02.746Z
- Viewport: 1440px
- Reference pages: 10 · Compare pages: 15
- Findings: **41** (high 0 · medium 7 · low 34)

## Instructions for the agent

Visual QA of C2 block padding and section spacing: compare-against pages (target) vs redesigned live C2 pages (reference).

- Treat "reference" pages as the source of truth for the C2 spacing scale.
- Fix systemic issues first: a token that renders the wrong px on many sections is a token-definition bug, not a per-section bug.
- Prefer spacing-* section/block tokens over custom CSS padding or margins.
- Do not change reference pages. Values are computed CSS px at the stated viewport.
- Use the design references (Consonant foundations, Figma frames) as the spec when the live reference and this report disagree or a block has no C2 reference.
- Negative margins around -32px on reference pages come from rounded-corner overlaps; large negative margins come from scroll effects — do not copy them as spacing.

## Design system references

| Kind | Reference |
|---|---|
| design-system | [Consonant foundations](https://adobecom.github.io/consonant/?path=/docs/foundations-analytics-dashboard--docs) |
| figma | [Figma C2 – Cards](https://www.figma.com/design/hVUf8gwf7USwNGpYKPqKgo/C2---Cards?node-id=4737-151203&t=BkyCqkgPhT3Z3KNa-0) |
| figma | [Figma C2 – Rich Content](https://www.figma.com/design/kEJ8qfXSgEqInVtJL7P6Ld/C2---Rich-Content?node-id=4008-55069&t=lOAJQgTSntHp6) |

> Figma links need a signed-in Figma session (or the Figma MCP/dev-mode) to read specs.

## Systemic issues (fix these first)

| Severity | Rule | Subject | Actual | Expected (C2) | Occurrences | Pages | Fix |
|---|---|---|---|---|---|---|---|
| med | section-token-unknown | `2xl-top` | 128px | — | 6 | 5 | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |
| med | section-token-unknown | `5xl-bottom` | 240px | — | 1 | 1 | Replace "spacing-5xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |

## Best-practice checks per compare page

| Page | Score | Uses C2 foundation (meta foundation=c2) | Every padded section uses a spacing-* token | Section tokens resolve to C2 values | Section tokens exist in C2 scale | Block padding/margins match C2 | Block variants exist on C2 |
|---|---|---|---|---|---|---|---|
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/?eventlibs=summit-na&milolibs=summit-na | 5/6 | ✅ | ✅ | ✅ | ❌ ×1 | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/agenda?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/attend?eventlibs=summit-na&milolibs=summit-na | 5/6 | ✅ | ✅ | ✅ | ❌ ×2 | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/become-a-sponsor?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/become-a-sponsor/thank-you?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/certifications?eventlibs=summit-na&milolibs=summit-na | 5/6 | ✅ | ✅ | ✅ | ❌ ×1 | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/faq?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/faq/online?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/hotels?eventlibs=summit-na&milolibs=summit-na | 5/6 | ✅ | ✅ | ✅ | ❌ ×1 | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/preconference?eventlibs=summit-na&milolibs=summit-na | 5/6 | ✅ | ✅ | ✅ | ❌ ×1 | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/pricing?eventlibs=summit-na&milolibs=summit-na | 5/6 | ✅ | ✅ | ✅ | ❌ ×1 | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/speakers/online?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/sponsors?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/sponsors/online?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| https://main--da-bacom-events--adobecom.aem.page/drafts/summit/summit-online?eventlibs=summit-na&milolibs=summit-na | 6/6 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

## Reference C2 scale

### Section spacing tokens (computed padding)

| Token side | Class | C2 px | Reference observed | Compare observed |
|---|---|---|---|---|
| 2xl-bottom | `spacing-2xl` | 128 | 128 2 | 128 6 |
| 2xs-bottom | `spacing-2xs` | 24 | 24 3 |  |
| 3xl-bottom | `spacing-3xl` | 128 | 128 14 |  |
| 3xl-top | `spacing-3xl` | 128 | 128 3 |  |
| 4xl-top | `spacing-4xl` | 128 | 128 10 |  |
| 5xl-top | `spacing-5xl` | 240 | 240 1 | 240 1 |
| lg-bottom | `spacing-lg` | 64 | 64 3 | 64 1 |
| lg-top | `spacing-lg` | 64 | 64 2 | 64 13 |
| md-bottom | `spacing-md` | 48 | 48 5 | 48 3 |
| md-top | `spacing-md` | 48 | 48 2 | 48 19 |
| sm-bottom | `spacing-sm` | 40 | 40 1 | 40 1 |
| sm-top | `spacing-sm` | 40 | 40 2 | 40 1 |
| xl-bottom | `spacing-xl` | 128 | 128 6 | 128 31 |
| xl-top | `spacing-xl` | 128 | 128 15 | 128 28 |
| xs-bottom | `spacing-xs` | 32 | 32 12 | 32 3 |
| xs-top | `spacing-xs` | 32 | 32 1 |  |

### Blocks (pt/pb/mt/mb)

| Block + tokens | C2 spacing |
|---|---|
| `base-card` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `base-card spacing-xs-bottom` | paddingTop 0, paddingBottom 32, marginTop 0, marginBottom 0 |
| `brand-concierge` | paddingTop 80, paddingBottom 12, marginTop 0, marginBottom 0 |
| `comparison-table-c2 spacing-lg` | paddingTop 64, paddingBottom 64, marginTop 0, marginBottom 0 |
| `elastic-carousel` | paddingTop 2, paddingBottom 2, marginTop 0, marginBottom 0 |
| `explore-card` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `faq` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `firefly-globe` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `globe-gallery` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `hover-list` | paddingTop 128, paddingBottom 128, marginTop 0, marginBottom 0 |
| `hub-hero` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `logo-ticker` | paddingTop 24, paddingBottom 24, marginTop 0, marginBottom 0 |
| `news` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `offer-hero` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `pdf-space` | paddingTop 0, paddingBottom 44, marginTop 0, marginBottom 0 |
| `product-marquee-grid` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `quick-actions spacing-4xl` | paddingTop 128, paddingBottom 128, marginTop 0, marginBottom 0 |
| `quote` | paddingTop 64, paddingBottom 64, marginTop 0, marginBottom 0 |
| `rich-content` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-2xs-bottom spacing-2xs-top` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-2xs-top` | paddingTop 24, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-3xl-top` | paddingTop 128, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-5xl` | paddingTop 240, paddingBottom 240, marginTop 0, marginBottom 0 |
| `rich-content spacing-lg-bottom` | paddingTop 0, paddingBottom 64, marginTop 0, marginBottom 0 |
| `rich-content spacing-lg-top` | paddingTop 64, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-md-top` | paddingTop 48, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-sm-top` | paddingTop 40, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-xs-bottom` | paddingTop 0, paddingBottom 32, marginTop 0, marginBottom 0 |
| `rich-content spacing-xs-bottom spacing-xs-top` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `rich-content spacing-xs-top` | paddingTop 32, paddingBottom 0, marginTop 0, marginBottom 0 |
| `roller-carousel` | paddingTop 0, paddingBottom 32, marginTop -32, marginBottom -32 |
| `router-marquee` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `side-by-side` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `side-by-side spacing-2xs-bottom` | paddingTop 0, paddingBottom 24, marginTop 0, marginBottom 0 |
| `side-by-side spacing-3xl-bottom` | paddingTop 0, paddingBottom 128, marginTop 0, marginBottom 0 |
| `side-by-side spacing-3xl-bottom spacing-sm-top` | paddingTop 40, paddingBottom 128, marginTop 0, marginBottom 0 |
| `side-by-side spacing-3xl-bottom spacing-xs-top` | paddingTop 32, paddingBottom 128, marginTop 0, marginBottom 0 |
| `side-by-side spacing-md-bottom spacing-sm-top` | paddingTop 40, paddingBottom 48, marginTop 0, marginBottom 0 |
| `side-by-side spacing-xs-top` | paddingTop 32, paddingBottom 0, marginTop 0, marginBottom 8 |
| `social-proof` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `split-aside-grid` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `split-aside-grid spacing-sm-top` | paddingTop 40, paddingBottom 0, marginTop 0, marginBottom 0 |
| `split-hero` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |
| `visually-hidden` | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 |

## Findings by page

### Adobe Summit – The Customer Experience Conference | March 22–25, 2027

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F001 | med | section #0 · 2xl-top | section-token-unknown | 128px | — | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |
| F008 | low | section #2 · block event-carousel | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F009 | low | section #2 · block carousel-track | block-no-reference | paddingTop 4, paddingBottom 4, marginTop 28, marginBottom 28 | — | No action from this audit; verify against the C2 design spec manually. |

### Why attend | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/attend?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F002 | med | section #0 · 2xl-top | section-token-unknown | 128px | — | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |
| F003 | med | section #6 · 2xl-top | section-token-unknown | 128px | — | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |

### Adobe certification exams | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/certifications?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F004 | med | section #0 · 2xl-top | section-token-unknown | 128px | — | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |
| F013 | low | section #2 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Hotels | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/hotels?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F005 | med | section #2 · 5xl-bottom | section-token-unknown | 240px | — | Replace "spacing-5xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |

### Preconference | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/preconference?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F006 | med | section #0 · 2xl-top | section-token-unknown | 128px | — | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |
| F020 | low | section #3 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F021 | low | section #5 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Pricing | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/pricing?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F007 | med | section #4 · 2xl-top | section-token-unknown | 128px | — | Replace "spacing-2xl" with a token from the C2 scale (see Reference scale); confirm the intended value with design. |
| F022 | low | section #2 · block pricing-panel | block-no-reference | paddingTop 54, paddingBottom 54, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F023 | low | section #3 · block pricing-panel | block-no-reference | paddingTop 54, paddingBottom 54, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Agenda | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/agenda?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F010 | low | section #5 · block quote-mosaic | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Become a Sponsor | Adobe Summit 2027 | The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/become-a-sponsor?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F011 | low | section #2 · block aside-c2 | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Become a Sponsor – Thank you | Adobe Summit 2027 | The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/become-a-sponsor/thank-you?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F012 | low | section #2 · block aside-c2 | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### FAQ | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/faq?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F014 | low | section #1 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F015 | low | section #2 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F016 | low | section #3 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F017 | low | section #4 · block faq-panel | block-no-reference | paddingTop 40, paddingBottom 44, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### FAQ | Adobe Summit 2026 – The Digital Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/faq/online?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F018 | low | section #0 · block media-split-hero | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F019 | low | section #1 · block faq-panel | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Speakers | Adobe Summit 2026 – The Digital Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/speakers/online?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F024 | low | section #0 · block media-split-hero | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Sponsors | Adobe Summit 2027 | The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/sponsors?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F025 | low | section #1 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F026 | low | section #2 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F027 | low | section #3 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F028 | low | section #4 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F029 | low | section #5 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F030 | low | section #6 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F031 | low | section #7 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Sponsors | Adobe Summit 2026 | The Digital Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/sponsors/online?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F032 | low | section #0 · block media-split-hero | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F033 | low | section #1 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F034 | low | section #2 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F035 | low | section #3 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F036 | low | section #4 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F037 | low | section #5 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F038 | low | section #6 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F039 | low | section #7 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |
| F040 | low | section #8 · block image-links | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

### Online | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/summit-online?eventlibs=summit-na&milolibs=summit-na

| ID | Sev | Where | Rule | Actual | Expected | Fix |
|---|---|---|---|---|---|---|
| F041 | low | section #5 · block quote-mosaic | block-no-reference | paddingTop 0, paddingBottom 0, marginTop 0, marginBottom 0 | — | No action from this audit; verify against the C2 design spec manually. |

## Page structure (computed px)

### [reference] Adobe: Creative, marketing and document management solutions

URL: https://www.adobe.com/ · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | visually-hidden: 0/0, 0/0; router-marquee: 0/0, 0/0 |
| 1 | spacing-xl-top spacing-xs-bottom | 128/32 | -32/0 | rich-content: 0/0, 0/0 |
| 2 | — | 0/0 | 0/0 | elastic-carousel: 2/2, 0/0 |
| 3 | spacing-xs-bottom spacing-3xl-top | 128/32 | 0/0 | rich-content: 0/0, 0/0 |
| 4 | — | 0/0 | 0/0 | base-card: 0/0, 0/0 |
| 5 | spacing-3xl-bottom | 0/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 6 | — | 0/0 | 0/0 | rich-content: 0/0, 0/0 |
| 7 | — | 0/0 | 0/0 | rich-content: 0/0, 0/0 |
| 8 | — | 0/0 | 0/0 | rich-content: 0/0, 0/0 |
| 9 | spacing-3xl-bottom | 0/128 | 0/-32 | news: 0/0, 0/0 |
| 10 | spacing-4xl-top | 128/0 | 0/-100 | rich-content: 0/0, 0/0 |
| 11 | — | 0/0 | 0/0 | explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |

### [reference] Adobe Firefly - Free Generative AI for Creatives

URL: https://www.adobe.com/products/firefly.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | product-marquee-grid: 0/0, 0/0; rich-content spacing-5xl: 240/240, 0/0; quick-actions spacing-4xl: 128/128, 0/0 |
| 1 | spacing-xl-top | 128/0 | -32/0 | rich-content spacing-xs-bottom: 0/32, 0/0 |
| 2 | — | 0/0 | 0/0 | side-by-side spacing-3xl-bottom: 0/128, 0/0; side-by-side spacing-3xl-bottom: 0/128, 0/0; side-by-side spacing-2xs-bottom: 0/24, 0/0 |
| 3 | — | 0/0 | 0/-32 | firefly-globe: 0/0, 0/0 |
| 4 | spacing-md-top | 48/0 | 0/0 | rich-content spacing-2xs-top spacing-2xs-bottom: 0/0, 0/0; split-aside-grid spacing-sm-top: 40/0, 0/0; hover-list: 128/128, 0/0 |
| 5 | spacing-xl | 128/128 | -32/0 | rich-content spacing-xs-bottom: 0/32, 0/0; side-by-side: 0/0, 0/8; side-by-side: 0/0, 0/0; side-by-side spacing-sm-top spacing-md-bottom: 40/48, 0/0 |
| 6 | spacing-xl-top spacing-xs-bottom | 128/32 | -32/0 | rich-content: 0/0, 0/0 |
| 7 | — | 0/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |

### [reference] Adobe Acrobat | Manage all your documents with trusted PDF tools

URL: https://www.adobe.com/acrobat.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | split-hero: 0/0, 0/0 |
| 1 | spacing-xl-top spacing-xs-bottom | 128/32 | -1645/0 | rich-content: 0/0, 0/0 |
| 2 | spacing-3xl-bottom | 0/128 | 0/-32 | explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 3 | spacing-4xl-top | 128/0 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0; split-aside-grid: 0/0, 0/0; hover-list: 128/128, 0/0 |
| 4 | spacing-xl-top spacing-xs-bottom | 128/32 | -32/0 | rich-content: 0/0, 0/0 |
| 5 | spacing-3xl-bottom | 0/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 6 | spacing-3xl-bottom | 0/128 | 0/0 | social-proof: 0/0, 0/0 |
| 7 | — | 0/0 | 0/0 | rich-content spacing-lg-bottom: 0/64, 0/0 |
| 13 | spacing-xs-bottom | 0/32 | 0/0 | rich-content spacing-xs-top: 32/0, 0/0 |
| 14 | — | 0/0 | 0/0 | rich-content: 0/0, 0/0 |
| 15 | spacing-3xl-top spacing-xl-bottom | 128/128 | 0/-32 | rich-content: 0/0, 0/0; faq: 0/0, 0/0 |
| 16 | spacing-sm-top | 40/0 | 0/0 | — |
| 17 | — | 0/0 | 0/0 | brand-concierge: 80/12, 0/0 |

### [reference] Official Adobe Photoshop | Free Trial and Online Photo & Design App

URL: https://www.adobe.com/products/photoshop.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | split-hero: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | -32/0 | rich-content: 0/0, 0/0 |
| 2 | — | 0/0 | 0/-32 | side-by-side spacing-xs-top spacing-3xl-bottom: 32/128, 0/0; side-by-side spacing-3xl-bottom: 0/128, 0/0; side-by-side spacing-2xs-bottom: 0/24, 0/0 |
| 3 | spacing-4xl-top | 128/0 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0; split-aside-grid: 0/0, 0/0; hover-list: 128/128, 0/0 |
| 4 | spacing-xl-top spacing-2xl-bottom | 128/128 | -32/0 | rich-content spacing-xs-top spacing-xs-bottom: 0/0, 0/0; side-by-side spacing-xs-top: 32/0, 0/8; side-by-side: 0/0, 0/0 |
| 5 | — | 0/0 | 0/-32 | quote: 64/64, 0/0 |
| 6 | spacing-4xl-top | 128/0 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0 |
| 13 | — | 0/0 | 0/0 | rich-content spacing-2xs-top: 24/0, 0/0 |
| 14 | spacing-md-bottom | 0/48 | 0/0 | rich-content spacing-3xl-top: 128/0, 0/0; faq: 0/0, 0/0 |
| 15 | — | 0/0 | 0/0 | brand-concierge: 80/12, 0/0 |

### [reference] Professional video editing software | Adobe Premiere

URL: https://www.adobe.com/products/premiere.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | split-hero: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | -1645/0 | rich-content: 0/0, 0/0 |
| 2 | — | 0/0 | 0/-32 | side-by-side spacing-sm-top spacing-3xl-bottom: 40/128, 0/0; side-by-side spacing-3xl-bottom: 0/128, 0/0; side-by-side spacing-2xs-bottom: 0/24, 0/0 |
| 3 | spacing-4xl-top | 128/0 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0; split-aside-grid spacing-sm-top: 40/0, 0/0; hover-list: 128/128, 0/0 |
| 4 | spacing-xl-top spacing-2xl-bottom | 128/128 | -32/0 | rich-content spacing-xs-top spacing-xs-bottom: 0/0, 0/0; side-by-side spacing-xs-top: 32/0, 0/8; side-by-side: 0/0, 0/0 |
| 5 | — | 0/0 | 0/-32 | quote: 64/64, 0/0 |
| 6 | spacing-4xl-top | 128/0 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0 |
| 13 | — | 0/0 | 0/0 | rich-content spacing-sm-top: 40/0, 0/0 |
| 14 | spacing-md-bottom | 0/48 | 0/0 | rich-content spacing-3xl-top: 128/0, 0/0; faq: 0/0, 0/0 |
| 15 | — | 0/0 | 0/0 | brand-concierge: 80/12, 0/0 |

### [reference] PDFs and digital documents for every industry | Adobe Acrobat

URL: https://www.adobe.com/acrobat/pdf-and-document-essentials.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | hub-hero: 0/0, 0/0 |
| 1 | spacing-lg | 64/64 | 0/-32 | logo-ticker: 24/24, 0/0 |
| 2 | spacing-4xl-top spacing-2xs-bottom | 128/24 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0; side-by-side: 0/0, 0/0 |
| 3 | — | 0/0 | 0/0 | pdf-space: 0/44, 0/0 |
| 4 | spacing-xs-bottom | 0/32 | 0/0 | rich-content: 0/0, 0/0 |
| 5 | spacing-3xl-bottom | 0/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 6 | spacing-xl-top spacing-2xs-bottom | 128/24 | 0/0 | rich-content: 0/0, 0/0 |

### [reference] Adobe Creative Cloud Pro | 20+ Apps & AI to Create Anything

URL: https://www.adobe.com/creativecloud/creativity-and-design.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | hub-hero: 0/0, 0/0 |
| 1 | spacing-lg | 64/64 | 0/-32 | logo-ticker: 24/24, 0/0 |
| 2 | spacing-3xl-top spacing-xs-bottom | 128/32 | 0/0 | rich-content: 0/0, 0/0 |
| 3 | spacing-2xs-bottom | 0/24 | 0/-32 | explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 4 | spacing-4xl-top | 128/0 | 0/0 | rich-content spacing-xs-bottom: 0/32, 0/0; side-by-side: 0/0, 0/0 |
| 5 | — | 0/0 | 0/0 | globe-gallery: 0/0, 0/0 |
| 6 | spacing-4xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 19 | spacing-md | 48/48 | 0/0 | rich-content: 0/0, 0/0 |

### [reference] Creative Cloud Pro | Adobe

URL: https://www.adobe.com/creativecloud/pro.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-sm-top | 40/0 | 0/-32 | offer-hero: 0/0, 0/0 |
| 1 | — | 0/0 | 0/0 | rich-content: 160/80, 0/0 |
| 2 | spacing-xl-top spacing-xs-bottom | 128/32 | -32/0 | rich-content: 0/0, 0/0 |
| 3 | spacing-3xl-bottom | 0/128 | 0/0 | explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 4 | spacing-xs-bottom | 0/32 | 0/0 | rich-content: 0/0, 0/0 |
| 5 | spacing-3xl-bottom | 0/128 | 0/0 | explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 6 | spacing-xs-bottom | 0/32 | 0/0 | rich-content: 0/0, 0/0 |
| 7 | spacing-xl-bottom | 0/128 | 0/-32 | explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 8 | — | 0/0 | 0/0 | roller-carousel: 0/32, -32/-32 |
| 9 | spacing-xl-top | 128/0 | -32/0 | rich-content spacing-xs-bottom: 0/32, 0/0 |
| 10 | spacing-3xl-bottom | 0/128 | 0/-32 | base-card spacing-xs-bottom: 0/32, 0/0; base-card spacing-xs-bottom: 0/32, 0/0; base-card spacing-xs-bottom: 0/32, 0/0 |
| 11 | spacing-xl-bottom | 0/128 | 0/-32 | rich-content: 0/0, 0/0; faq: 0/0, 0/0 |
| 12 | spacing-5xl-top | 240/0 | 0/-100 | rich-content: 0/0, 0/0 |
| 13 | spacing-md-bottom | 0/48 | 0/0 | quote: 64/64, 0/0 |
| 14 | — | 0/0 | 0/0 | brand-concierge: 80/12, 0/0 |

### [reference] Adobe Acrobat Studio — The AI-powered PDF and design solution

URL: https://www.adobe.com/acrobat/acrobat-studio.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/-32 | offer-hero: 0/0, 0/0 |
| 1 | spacing-md-bottom | 0/48 | 0/0 | rich-content: 160/80, 0/0 |
| 2 | spacing-xl-top spacing-3xl-bottom | 128/128 | -32/0 | rich-content: 0/0, 0/32; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 3 | spacing-3xl-bottom | 0/128 | 0/0 | rich-content: 0/0, 0/32; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 4 | spacing-3xl-bottom | 0/128 | 0/0 | rich-content: 0/0, 0/32; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0; explore-card: 0/0, 0/0 |
| 5 | spacing-3xl-bottom | 0/128 | 0/0 | social-proof: 0/0, 0/0 |
| 6 | spacing-xs- | 32/32 | 0/0 | rich-content: 0/0, 0/0 |
| 7 | spacing-xl-bottom | 0/128 | 0/-32 | base-card spacing-xs-bottom: 0/32, 0/0; base-card spacing-xs-bottom: 0/32, 0/0; base-card spacing-xs-bottom: 0/32, 0/0 |
| 8 | spacing-4xl-top | 128/0 | 0/-100 | rich-content: 0/0, 0/0 |
| 9 | — | 0/0 | 0/0 | brand-concierge: 80/12, 0/0 |

### [reference] Adobe Acrobat plans and pricing

URL: https://www.adobe.com/acrobat/plans.html · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl-top spacing-lg-bottom | 128/64 | 0/0 | rich-content spacing-md-top: 48/0, 0/0 |
| 6 | — | 0/0 | 0/0 | comparison-table-c2 spacing-lg: 64/64, 0/0 |
| 7 | spacing-xs | 32/32 | 0/0 | rich-content: 0/0, 0/0 |
| 8 | spacing-3xl-bottom | 0/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 9 | spacing-xl-bottom | 0/128 | 0/-32 | rich-content: 0/0, 0/0; faq: 0/0, 0/0; rich-content spacing-lg-top: 64/0, 0/0 |
| 10 | spacing-sm-bottom | 0/40 | 0/0 | — |

### [compare] Adobe Summit – The Customer Experience Conference | March 22–25, 2027

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-2xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 2 | spacing-lg-top spacing-sm-bottom | 64/40 | 0/0 | event-carousel: 0/0, 0/0; carousel-track: 4/4, 28/28 |
| 3 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 4 | spacing-lg-top | 64/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 5 | spacing-md-top | 48/0 | 0/0 | base-card: 0/0, 0/0 |
| 6 | spacing-md-top spacing-xl-bottom | 48/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 7 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 8 | spacing-lg-top spacing-xl-bottom | 64/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 9 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0; logo-ticker: 24/24, 0/0 |

### [compare] Agenda | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/agenda?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl-bottom | 0/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 2 | spacing-xl | 128/128 | -32/-32 | rich-content: 0/0, 0/0 |
| 3 | spacing-lg-top | 64/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 4 | spacing-md-top spacing-xl-bottom | 48/128 | 0/0 | rich-content: 0/0, 0/0 |
| 5 | — | 0/0 | 0/0 | quote-mosaic: 0/0, 0/0 |

### [compare] Why attend | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/attend?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-2xl | 128/128 | 0/-32 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 2 | spacing-md-top spacing-xl-bottom | 48/128 | 0/0 | base-card: 0/0, 0/0 |
| 3 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 4 | spacing-lg-top | 64/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 5 | spacing-md-top spacing-xl-bottom | 48/128 | 0/0 | rich-content: 0/0, 0/0 |
| 6 | spacing-2xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |

### [compare] Become a Sponsor | Adobe Summit 2027 | The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/become-a-sponsor?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl-bottom | 0/128 | 0/0 | rich-content: 0/0, 0/0 |
| 2 | spacing-xl | 128/128 | 0/0 | aside-c2: 0/0, 0/0 |

### [compare] Become a Sponsor – Thank you | Adobe Summit 2027 | The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/become-a-sponsor/thank-you?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl-bottom | 0/128 | 0/0 | rich-content: 0/0, 0/0 |
| 2 | spacing-xl | 128/128 | 0/0 | aside-c2: 0/0, 0/0 |

### [compare] Adobe certification exams | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/certifications?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-2xl | 128/128 | 0/-32 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 2 | spacing-lg-top spacing-md-bottom | 64/48 | 0/0 | faq-panel: 40/44, 0/0 |
| 3 | spacing-xl | 128/128 | 0/0 | base-card: 0/0, 0/0 |

### [compare] FAQ | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/faq?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | — | 0/0 | 0/0 | faq-panel: 40/44, 0/0 |
| 2 | spacing-lg-top | 64/0 | 0/0 | faq-panel: 40/44, 0/0 |
| 3 | spacing-lg-top | 64/0 | 0/0 | faq-panel: 40/44, 0/0 |
| 4 | spacing-lg-top spacing-xl-bottom | 64/128 | 0/0 | faq-panel: 40/44, 0/0 |

### [compare] FAQ | Adobe Summit 2026 – The Digital Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/faq/online?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | media-split-hero: 0/0, 0/0 |
| 1 | spacing-xl | 128/128 | 0/0 | faq-panel: 0/0, 0/0 |

### [compare] Hotels | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/hotels?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-lg-bottom | 0/64 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 2 | spacing-5xl | 240/240 | 0/0 | rich-content: 0/0, 0/0 |

### [compare] Preconference | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/preconference?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-2xl | 128/128 | 0/-32 | rich-content: 0/0, 0/0 |
| 1 | spacing-xl | 128/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 2 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 3 | spacing-lg-top spacing-md-bottom | 64/48 | 0/0 | faq-panel: 40/44, 0/0 |
| 4 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 5 | spacing-lg-top spacing-md-bottom | 64/48 | 0/0 | faq-panel: 40/44, 0/0 |
| 6 | spacing-xl | 128/128 | 0/0 | base-card: 0/0, 0/0 |

### [compare] Pricing | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/pricing?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-xs-bottom | 0/32 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 2 | spacing-md-top spacing-xs-bottom | 48/32 | 0/0 | pricing-panel: 54/54, 0/0 |
| 3 | spacing-sm-top spacing-xl-bottom | 40/128 | 0/0 | pricing-panel: 54/54, 0/0 |
| 4 | spacing-2xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |

### [compare] Speakers | Adobe Summit 2026 – The Digital Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/speakers/online?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | media-split-hero: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 2 | spacing-lg-top spacing-xl-bottom | 64/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 3 | — | 0/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 4 | — | 0/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 5 | — | 0/0 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |

### [compare] Sponsors | Adobe Summit 2027 | The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/sponsors?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | — | 0/0 | 0/0 | image-links: 0/0, 0/0 |
| 2 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 3 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 4 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 5 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 6 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 7 | spacing-md-top spacing-xl-bottom | 48/128 | 0/0 | image-links: 0/0, 0/0 |

### [compare] Sponsors | Adobe Summit 2026 | The Digital Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/sponsors/online?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | — | 0/0 | 0/0 | media-split-hero: 0/0, 0/0 |
| 1 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0; image-links: 0/0, 0/0 |
| 2 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 3 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 4 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 5 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 6 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 7 | spacing-md-top | 48/0 | 0/0 | image-links: 0/0, 0/0 |
| 8 | spacing-md-top spacing-xl-bottom | 48/128 | 0/0 | image-links: 0/0, 0/0; rich-content: 0/0, 0/0 |

### [compare] Online | Adobe Summit 2027 – The Customer Experience Conference

URL: https://main--da-bacom-events--adobecom.aem.page/drafts/summit/summit-online?eventlibs=summit-na&milolibs=summit-na · foundation: c2

| # | Tokens | Padding t/b | Margin t/b | Blocks (name tokens: pad t/b, margin t/b) |
|---|---|---|---|---|
| 0 | spacing-xl | 128/128 | 0/0 | rich-content: 0/0, 0/0 |
| 1 | spacing-xs-bottom | 0/32 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 2 | spacing-xl-top | 128/0 | 0/0 | rich-content: 0/0, 0/0 |
| 3 | spacing-lg-top spacing-xl-bottom | 64/128 | 0/0 | base-card: 0/0, 0/0; base-card: 0/0, 0/0 |
| 4 | spacing-xl | 128/128 | -32/-32 | rich-content: 0/0, 0/0 |
| 5 | — | 0/0 | 0/0 | quote-mosaic: 0/0, 0/0 |

<!-- Machine-readable version: export JSON with the same schema. -->
