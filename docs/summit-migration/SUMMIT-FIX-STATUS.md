# Summit fix list: status

Status of every row in SUMMIT-FIX-LIST.md (review of 2026-12-15), after batches 1 to 4 and the pricing, why-attend, preconference, hotels, certifications and agenda REBUILD files. Pages: `https://main--da-bacom-events--adobecom.aem.page/summit/<page>?eventlibs=summit-na` (moved from `/drafts/summit/` on 2026-12-17; Speakers (online), Sponsors and Sponsors (online) are out of scope and stay in `/drafts/summit/`). Use a private window or Empty Cache and Hard Reload.

Re-review only rows marked Done or Partly done; the others are waiting on the owner named in their status.

## Global fixes

| ID | Status | Notes |
|---|---|---|
| G1 | Done | Summit adds navigation clearance above the first section’s own spacing. QA should check the resulting gap with the shared Event-libs tokens. |
| G2 | Done / resolved | "Keep up with Adobe Summit" without the period. The rest (copyright year from the C2 footer, pattern background, #AdobeSummit caption, icons) follows the Milo C2 footer as on adobe.com (design team 2026-12-16) |
| G3 | Done / resolved | "Summit on demand" label. Button states and the mobile menu follow the Milo C2 nav as on adobe.com |
| G4 | Done | The page Metadata sits in the last section; no empty trailing section |
| G5 | Done / resolved | Footer year: see G2. Home sponsors heading 2027 (draft copy). sponsors/online 2026 framing: content owner (D12) |
| G6 | Decided | No ribbon (see HOME-27) |
| G7, G8 | Resolved | Design team 2026-12-16: follow what Milo C2 renders on adobe.com (h1 56px from 768px, body-md); no Summit type overrides |

## Summary

| Status | Rows |
|---|---|
| Done | 77 |
| Done (draft copy) | 7 |
| Partly done | 3 |
| Decided | 6 |
| Resolved: Milo C2 type, as on adobe.com | 23 |
| Resolved: follow Milo C2, as on adobe.com | 59 |
| Resolved: matches adobe.com | 7 |
| Not done yet | 0 |
| Open: design team | 1 |
| Open: REBUILD files | 1 |
| Open: content owner | 5 |
| Open: sponsors on hold | 0 |
| Open: Milo C2 default | 1 |
| Open: shared global nav | 0 |
| Skipped (earlier decision) | 8 |

## Rows

| ID | Sev | Section / block | Status | Notes |
|---|---|---|---|---|
| HOME-01 | P1 | Testimonials (after attendance) | Open: content owner | testimonials: slides exist only in the prototype (FPO) |
| HOME-02 | P1 | Sessions (Hover List) | Decided | the live home page no longer has the topic list; Level up stays a featured card |
| HOME-03 | P2 | Experiences cards (S4–S6) | Skipped (earlier decision) | removing grid-width-6 (2-up cards at 960px, design review round 1) |
| HOME-04 | P2 | Experience card actions | Done (draft copy) | "Learn more" (Why attend) on the AI and Community Pavilion cards; "Browse exams" kept (confirm with content) |
| HOME-05 | P2 | Marquee divider and copy rhythm | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| HOME-06 | P2 | Marquee height and padding | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| HOME-07 | P2 | Light panel overlap (marquee → speakers, experiences → attendance) | Done | white panels with rounded corners (rounded-corners-top/bottom + background #fff); radius is the Milo token (22px below 1440) |
| HOME-08 | P2 | Marquee type tiers | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| HOME-09 | P2 | Marquee overlay | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| HOME-10 | P2 | Marquee content inset | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| HOME-11 | P3 | Marquee play/pause control | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| HOME-12 | P3 | Marquee dates copy | Done (draft copy) | marquee dates with " - " separators |
| HOME-13 | P2 | Section heading groups (speakers, experiences, attendance, sponsors) | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| HOME-14 | P2 | Speakers heading copy | Decided | superseded: the live home page now has its 2027 heading and lineup |
| HOME-15 | P2 | Speakers rail content | Decided | superseded: the live home page now has its 2027 heading and lineup |
| HOME-16 | P2 | Speaker card geometry and media | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 base-card and modal as on adobe.com (no speaker-card or modal redesign) |
| HOME-17 | P2 | Speaker card type | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| HOME-18 | P2 | Speaker modal | Decided | home featured speakers stay plain cards, as on the live site (no modal) |
| HOME-19 | P2 | Card row gaps (experiences S4/S6, attendance S8) | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| HOME-20 | P3 | Base-card heading-5 tracking | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| HOME-21 | P2 | Attendance section shell | Partly done | #000 background done; 80px column gap / no grid-width-6 / 90-80 padding not done (grid widths and spacing spec) |
| HOME-22 | P2 | Attendance card actions | Done | card actions are plain links (standalone link); the link follows the card text as Milo C2 base-card does on adobe.com (no bottom alignment) |
| HOME-23 | P2 | Attendance card copy | Done (draft copy) | attendance card copy with an inline "View pricing." link (Milo branch keeps text links clickable above the card link) |
| HOME-24 | P2 | Sponsors heading content | Done (draft copy) | no "Sponsors" eyebrow; "Meet our 2027 Diamond sponsors."; heading colour stays Milo C2 |
| HOME-25 | P2 | Sponsors section shell and spacing | Partly done | rounded top corners done; the 100/48 padding and 64px gap follow the spacing spec instead |
| HOME-26 | P2 | Logo ticker | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: keep the Milo C2 motion as on adobe.com (card-grid stagger; logo-ticker scroll) |
| HOME-27 | P2 | Notification ribbon | Decided | no ribbon: Milo C2 has no ribbon block and its nav no promo bar; .summit-ribbon is not migrated |
| HOME-28 | P2 | Section rhythm inside the light panel | Open: REBUILD files | per-page pixel spacing; conflicts with the spacing spec (tokens only) - needs a decision with the REBUILD values |
| HOME-29 | P3 | Footer wordmark (G2 addendum) | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| AGENDA-01 | P1 | Agenda tabs / `tabs center pill` | Done | Milo branch Tabs (fit) |
| AGENDA-02 | P2 | Agenda tabs / pill styling and spacing | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| AGENDA-03 | P2 | Day schedule, in-person and online panels | Skipped (earlier decision) | reverse block choices already made (faq-panel, one schedule) |
| AGENDA-04 | P2 | Day grid (≥1200) / width | Resolved: follow Milo C2, as on adobe.com | the rebuild sets live widths in page CSS (1200 / 1360px containers, per-card stagger offsets); design team 2026-12-16: Milo C2 grids and widths, as on adobe.com |
| AGENDA-05 | P2 | Day cards / hover overlay accessibility | Done | photo tiles take focus (tabindex 0), reveal on focus, 0.85s fade |
| AGENDA-06 | P2 | Awards h2 and agenda heading h2 | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| AGENDA-07 | P2 | Agenda heading / motion | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| AGENDA-08 | P2 | Info grid panel → Awards band → agenda panel | Resolved: follow Milo C2, as on adobe.com | rounding moved to the neighbouring sections; the Awards photo already uses the live phone / tablet / desktop crops. Band min-height and body width are page CSS in the rebuild: Milo C2, as on adobe.com. Also: the Awards "Learn more" opens in a new window, as on live |
| AGENDA-09 | P2 | Info grid / columns, width and row gap | Resolved: follow Milo C2, as on adobe.com | the rebuild sets live widths in page CSS (1200 / 1360px containers, per-card stagger offsets); design team 2026-12-16: Milo C2 grids and widths, as on adobe.com |
| AGENDA-10 | P2 | Hero / `rich-content center narrow` | Resolved: follow Milo C2, as on adobe.com | the rebuild sets the hero column in page CSS; Milo C2 Rich Content columns, as on adobe.com |
| AGENDA-11 | P2 | Hero → info grid rhythm | Resolved: follow Milo C2, as on adobe.com | the rebuild sets live padding in page CSS (raw px); Milo C2 section spacing tokens, as on adobe.com |
| AGENDA-12 | P2 | Quote mosaic / quote slide-in | Done | quote slide-in from 1024px (source values) |
| AGENDA-13 | P3 | Disclaimer "Agenda subject to change" | Resolved: follow Milo C2, as on adobe.com | the rebuild sets live padding in page CSS (raw px); Milo C2 section spacing tokens, as on adobe.com |
| AGENDA-14 | P3 | Info grid / heading-5 tracking | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| ATTEND-01 | P1 | Info grid (S1) base-card row gap | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| ATTEND-02 | P2 | Hero (S0) band height, crop and copy position | Done | hero photo crops per width from the live page (Milo section background: phone, tablet, desktop; the 1920px crop has no Milo tier, desktop keeps the 1024px crop live shows at 1440). Band height and copy column follow Milo C2 (design team 2026-12-16), not the rebuild page CSS |
| ATTEND-03 | P2 | Hero → info grid join (panel shape) | Done | white panels with rounded corners (rounded-corners-top/bottom + background #fff); radius is the Milo token (22px below 1440) |
| ATTEND-04 | P2 | Content width: info grid, featured card, stats, source | Skipped (earlier decision) | removing grid-width-6 (2-up cards at 960px, design review round 1) |
| ATTEND-05 | P2 | Featured card "Make the case to attend." placement and spacing | Skipped (earlier decision) | a featured card in a fill-last-row grid breaks from 1280px (Milo applies fill-last-row only 768-1279) |
| ATTEND-06 | P2 | Info grid section padding (panel rhythm) | Resolved: follow Milo C2, as on adobe.com | the rebuild sets live padding in page CSS (raw px 68/100/124); design team 2026-12-16: Milo C2 section spacing tokens, as on adobe.com |
| ATTEND-07 | P2 | Stats (S4) columns and gaps | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| ATTEND-08 | P2 | Stats number and label type | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: no prototype type values; these event-libs blocks keep their current type |
| ATTEND-09 | P2 | Stats stagger | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: keep the Milo C2 motion as on adobe.com (card-grid stagger; logo-ticker scroll) |
| ATTEND-10 | P2 | Stat count-up accessibility | Done | counting number aria-hidden, final value visually hidden |
| ATTEND-11 | P2 | Stats heading "2026 attendees left ready to innovate." tier | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| ATTEND-12 | P2 | Stats heading motion | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| ATTEND-14 | P2 | Quote band (S6) join with the panel above and the footer below | Resolved: follow Milo C2, as on adobe.com | rounded bottom above the quote and no footer overlap are done; the rebuild's -132px / -32px quote overlap is page CSS (negative margin) with no Milo C2 option, so the quote band starts below the panel |
| ATTEND-15 | P2 | Quote text position | Done | same photo-quote inset as PRICING-14 |
| ATTEND-16 | P3 | Info-grid card title tracking | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| ATTEND-17 | P3 | Stats heading tracking below 1024 | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| ATTEND-18 | P3 | Source line "Source: 2026 attendee survey results" | Resolved: follow Milo C2, as on adobe.com | the rebuild sets the source line to 13.6px grey in page CSS; Milo C2 body type and spacing, as on adobe.com |
| BAS-01 | P1 | Section 2 "Sponsorship interest form" | Done | event-libs Sponsor Form: same fields and systems as the source (sponsor lead action on Adobe I/O Runtime, subscription API on opt-in); dry run on previews, posts for real on the production domain or with ?sponsor-form=live; not tested end to end (no test lead sent) |
| BAS-02 | P2 | Section 2 h2 `heading-2` "Sponsorship interest form" | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| BAS-03 | P2 | Page metadata | Done (draft copy) | sponsorship description (review copy) |
| BAS-04 | P3 | Section 3 `aside-c2 media-first` foreground | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| BAS-05 | P3 | Section 3 `aside-c2 media-first` | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| BASTY-01 | P2 | Section 1 hero `rich-content center narrow` + section 2 | Done (draft copy) | confirmation hero (eyebrow, h1, text, outline "Watch on demand"); the "Thank you." section removed |
| BASTY-02 | P2 | "Watch on demand" button | Done | black filled button (#_button-fill) |
| BASTY-03 | P2 | h2 "Thank you." `heading-2` (only if kept as a section heading) | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| BASTY-04 | P2 | Page metadata | Done | robots noindex, nofollow; own description (suggested copy, flag to content owner) |
| BASTY-05 | P3 | Section 3 `aside-c2 media-first` ("Why sponsor Adobe Summit" + video) | Open: content owner | keep or remove the sales aside on the thank-you page |
| CERT-01 | P1 | Exam accordion: deep links | Done | faq-panel ids, page#id opens and scrolls, open row updates the address (preconference ids-full-day / ids-half-day); all 27 ids match the live page; a nested exam opens its category and lands below the sticky navigation |
| CERT-02 | P2 | Hero (section 1): height and padding | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| CERT-03 | P2 | Hero → white panel join | Done | white panels with rounded corners (rounded-corners-top/bottom + background #fff); radius is the Milo token (22px below 1440) |
| CERT-04 | P2 | Hero background image | Done | hero photo crops per width from the live page (Milo section background: phone, tablet, desktop; the 1920px crop has no Milo tier, desktop keeps the 1024px crop live shows at 1440), as on attend |
| CERT-05 | P2 | Hero text column | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| CERT-06 | P2 | Intro h2 "Adobe Customer Experience Certification exams" (C4) | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| CERT-07 | P2 | Intro supporting copy (date line) (C4) | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| CERT-08 | P2 | Intro heading motion (C4) | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| CERT-09 | P2 | Intro text column | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| CERT-10 | P2 | Vertical rhythm (hero → intro → accordion → promo → footer) | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| CERT-11 | P2 | Accordion panel and promo width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| CERT-12 | P2 | Category triggers on mobile | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: no prototype type values; these event-libs blocks keep their current type |
| CERT-13 | P2 | Preconference promo (`base-card featured`) layout and media | Resolved: follow Milo C2, as on adobe.com | copy under the photo, no zoom (Base Card featured, featured-stacked, media-natural). The live page and the rebuild switch to a 596x474 crop on phones; a Milo C2 base card takes one image, so the wide banner shows at every width |
| CERT-14 | P3 | Accordion states and motion | Done | hover, focus ring, open-trigger corners and 350ms animation done; the rise-and-fade stays (Milo C2 faq behaviour, design team 2026-12-16) |
| CERT-15 | P3 | Exam links | Done | #_blank on certification.adobe.com and share.articulate.com links. Live and the rebuild also tell screen readers "(opens in a new window)"; Milo `#_blank` links do not, on adobe.com either (a Milo-wide item) |
| CERT-16 | P3 | Promo title tracking (C1) | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| CERT-17 | P3 | Intro "Certification FAQs" pill gap | Resolved: follow Milo C2, as on adobe.com | the rebuild sets the pill gap in page CSS; Milo C2 Rich Content spacing, as on adobe.com |
| CERT-18 | P3 | Page end / footer join (G4) | Done | G4: no empty last section |
| CERT-19 | P3 | Block choice for the exam list | Skipped (earlier decision) | reverse block choices already made (faq-panel, one schedule) |
| FAQ-01 | P2 | General / In-person / Summit Online `faq-panel` category triggers (`su | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: no prototype type values; these event-libs blocks keep their current type |
| FAQ-02 | P2 | `faq-panel` open/close motion | Done | faq-panel 350ms open/close (::details-content; Chromium) |
| FAQ-03 | P2 | S1 "Top questions" `faq-panel` → `.faq-panel-card` | Done | Top questions are closed rows with h3 triggers |
| FAQ-04 | P3 | `.faq-panel-card` motion | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: keep the Milo C2 FAQ rise-and-fade, as Milo faq does on adobe.com |
| FAQ-05 | P2 | All four `faq-panel` blocks | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| FAQ-06 | P2 | Panel titles `h2.faq-panel-title` ("Top questions", "General questions | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| FAQ-07 | P2 | S0 hero `rich-content` body "Your Adobe Summit questions, answered." | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| FAQ-09 | P1 | S0 hero under the gnav | Done | G1 nav-offset |
| FAQ-10 | P2 | "In-person Adobe Summit" → "Additional conference details" answer "Is  | Done | link goes to certifications |
| FAQ-11 | P3 | Copy | Done | hands-on labs, Contact information, +1.650.416.8162 |
| FAQ-12 | P3 | Heading order in "Top questions" | Done | Top questions are closed rows with h3 triggers |
| FAQ-13 | P3 | `details` items: deep links | Done | faq-panel ids, page#id opens and scrolls, open row updates the address (preconference ids-full-day / ids-half-day) |
| FAQON-01 | P2 | S0 hero (legacy `media-split-hero`, red #EB1000 + video) | Done | D10: light page intro instead of Media Split Hero; video dropped |
| FAQON-04 | P2 | S1 accordion: `faq-panel plain` | Done | default FAQ Panel (plain removed) |
| FAQON-05 | P2 | Heading structure | Done (draft copy) | panel title "Summit Online questions" |
| FAQON-06 | P2 | S1 section width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| FAQON-07 | P2 | Accordion open/close motion | Done | faq-panel 350ms open/close (::details-content; Chromium) |
| FAQON-08 | P2 | Copy, current-year references (G5 page body) | Open: content owner | online-page framing (D12) |
| FAQON-09 | P3 | Category label | Done | Summit overview |
| FAQON-10 | P3 | Deep links | Done | faq-panel ids, page#id opens and scrolls, open row updates the address (preconference ids-full-day / ids-half-day) |
| HOTELS-01 | P1 | Cards / `two-up` base-card grid | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| HOTELS-02 | P2 | Cards / grid width and gaps | Resolved: follow Milo C2, as on adobe.com | the rebuild narrows the card grid to 792px with page CSS gaps (22 / 54px); design team 2026-12-16: Milo C2 two-up grid, as on adobe.com |
| HOTELS-03 | P2 | Hero / `rich-content center narrow` | Resolved: follow Milo C2, as on adobe.com | the rebuild sets a 1100px hero column in page CSS; Milo C2 Rich Content columns, as on adobe.com |
| HOTELS-04 | P2 | Hero → cards rhythm | Resolved: follow Milo C2, as on adobe.com | the rebuild sets live padding in page CSS (raw px); Milo C2 section spacing tokens, as on adobe.com |
| HOTELS-05 | P2 | Safety band / h2 | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| HOTELS-06 | P2 | Safety band / height and background | Done | safety band photo crops per width from the live page (phone, tablet, desktop; the 1920px crop has no Milo tier). Band height follows Milo C2 (design team 2026-12-16), not the rebuild page CSS. Also: the Venetian map and LVCVA links open in a new window, as on live |
| HOTELS-07 | P2 | Safety band / content width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| HOTELS-08 | P2 | Safety band → footer join (G4) | Done | G4: no empty last section |
| HOTELS-09 | P3 | Cards / heading-5 tracking | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| PRECON-01 | P1 | Session accordions: deep links | Done | faq-panel ids, page#id opens and scrolls, open row updates the address (preconference ids-full-day / ids-half-day); the row lands 120px down, below the sticky navigation (2026-12-16 fix: the rise-in animation no longer throws the position off) |
| PRECON-02 | P2 | Session accordions: scroll on open | Done | courses: opened course scrolls to the top |
| PRECON-03 | P2 | Hero (section 1): height and padding | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| PRECON-04 | P2 | Hero → white panel join | Done | white panels with rounded corners (rounded-corners-top/bottom + background #fff); radius is the Milo token (22px below 1440) |
| PRECON-05 | P2 | Hero background image | Done | hero photo crops per width from the live page (Milo section background: phone, tablet, desktop; the 1920px crop has no Milo tier, desktop keeps the 1024px crop live shows at 1440), as on attend |
| PRECON-06 | P2 | Hero text column | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| PRECON-07 | P2 | Two image cards: grid width | Skipped (earlier decision) | removing grid-width-6 (2-up cards at 960px, design review round 1) |
| PRECON-08 | P2 | Two image cards: stacked gap | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| PRECON-09 | P3 | Card image scale-down | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| PRECON-10 | P2 | Intro h2 tiers ×2: "Full-day…" / "Half-day preconference training" (C4 | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| PRECON-11 | P2 | Intro supporting copy ×2 (C4) | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| PRECON-12 | P2 | Intro heading motion ×2 (C4) | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| PRECON-13 | P2 | Intro text columns ×2 | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| PRECON-14 | P2 | Vertical rhythm | Resolved: follow Milo C2, as on adobe.com | the rebuild sets these in page CSS (900px hero, 800px intro, raw px padding); design team 2026-12-16: Milo C2 columns and section spacing tokens, as on adobe.com |
| PRECON-15 | P2 | Session panels and promo width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| PRECON-16 | P2 | Session triggers on mobile | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: no prototype type values; these event-libs blocks keep their current type |
| PRECON-17 | P3 | Accordion states and motion | Done | hover, focus ring, open-trigger corners and 350ms animation done; the rise-and-fade stays (Milo C2 faq behaviour, design team 2026-12-16) |
| PRECON-18 | P3 | Session body copy and Register spacing | Done | course description grey, 16px spacing, Register 16px 0 |
| PRECON-19 | P3 | Morning/Afternoon group titles | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: no prototype type values; these event-libs blocks keep their current type |
| PRECON-20 | P2 | Certifications promo (`base-card featured`) layout and media | Resolved: follow Milo C2, as on adobe.com | copy under the photo, no zoom (Base Card featured, featured-stacked, media-natural). The live page and the rebuild switch to a 596x474 crop on phones; a Milo C2 base card takes one image, so the wide banner shows at every width |
| PRECON-21 | P3 | Card title tracking (C1), two cards and promo | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| PRECON-22 | P3 | Full-day "Preconference FAQs" pill gap | Resolved: follow Milo C2, as on adobe.com | the rebuild sets the pill gap in page CSS; Milo C2 Rich Content spacing, as on adobe.com |
| PRECON-23 | P3 | Page end / footer join (G4) | Done | G4: no empty last section |
| PRICING-01 | P1 | Group passes row: "Terms" link and Group Terms panel | Done | Terms link opens the Group Terms fragment (`fragments/pricing/terms-group`) in the Milo modal: dialog, focus trap, Escape, focus returns. Live uses a right-hand off-canvas panel; the rebuild's own dialog is not a Milo C2 component, so the Milo modal is used |
| PRICING-02 | P1 | Hero promo variants `#tapa` / `#mailing` | Done | new event-libs block Promo Variants: `#tapa` / `#mailing` show that promo's heading, description and Terms link (fragments terms-tapa / terms-mailing); copy from the live page |
| PRICING-03 | P2 | Option cards: "Register now" / "Register for free" actions | Done | card actions are plain links (standalone link); the link follows the card text as Milo C2 base-card does on adobe.com (no bottom alignment) |
| PRICING-04 | P2 | Option cards row gap | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| PRICING-05 | P2 | Option cards width and gaps | Skipped (earlier decision) | removing grid-width-6 (2-up cards at 960px, design review round 1) |
| PRICING-06 | P2 | Pricing modules container width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| PRICING-07 | P2 | Section rhythm: hero → cards → modules | Resolved: follow Milo C2, as on adobe.com | the REBUILD uses page CSS with raw px; design team 2026-12-16: Milo C2 section spacing tokens, as on adobe.com |
| PRICING-08 | P2 | White panel end over the quote photo, and the footer join | Done | white panels with rounded corners (rounded-corners-top/bottom + background #fff); radius is the Milo token (22px below 1440); 2026-12-16 fix: the white background had hidden the "Preconference and add-ons" panel (Pricing Panel now paints above section backgrounds) |
| PRICING-09 | P2 | Group / single price columns wrap "per pass" | Done | pricing-panel price layout (REBUILD values from the row) |
| PRICING-10 | P2 | Hero h1 column and description | Open: design team | hero h1 "Early Bird pricing available until December 31." wraps to 3 lines from 1440 (Milo C2 `narrow`, 800px column; h1 80px); the prototype has 2 lines from a 900px column in page CSS (Milo C2 has no 900px option). Without `narrow`: 3 / 2 / 2 / 2 / 1 lines at 375 / 768 / 1024 / 1440 / 1920 and a wider description (515 → 680px). Question for the design team: keep `narrow`, or drop it on pricing |
| PRICING-11 | P3 | Price date labels: tier name placement | Done | pricing-panel price layout (REBUILD values from the row) |
| PRICING-12 | P3 | Preconference prices and Guest Bash row layout | Done | pricing-panel price layout (REBUILD values from the row) |
| PRICING-13 | P3 | Pricing type details | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: no prototype type values; these event-libs blocks keep their current type |
| PRICING-14 | P2 | Quote text position | Done | event-libs photo-quote inset, from the REBUILD: 27px on phones, min(8.98%, 100px) from 768px, centred past 1572px |
| SPKON-01 | P2 | S0 hero `media-split-hero media-end` (legacy template) | Done | D10: light page intro instead of Media Split Hero; video dropped |
| SPKON-02 | P2 | S2 Featured speakers and S4 Session speakers card media (`base-card ca | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 base-card and modal as on adobe.com (no speaker-card or modal redesign) |
| SPKON-03 | P2 | Speaker card name and role | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| SPKON-04 | P2 | S2 and S4 card grids, row spacing | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| SPKON-05 | P2 | S2 and S4 `four-up` grid columns and width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| SPKON-06 | P2 | S2 and S4 grid at phone width | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 base-card and modal as on adobe.com (no speaker-card or modal redesign) |
| SPKON-07 | P2 | List length: S2 Featured speakers (no show-more) and S4 Session speake | Done | 12 first, 24 more per click, on both lists; status announced, aria-controls, focus moves to the first new card |
| SPKON-08 | P2 | S4 `.show-more` > `<button class="con-button outline button-l">View mo | Done | con-button outline button-md in the page font |
| SPKON-09 | P2 | `card-hover` variant hover state | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 base-card and modal as on adobe.com (no speaker-card or modal redesign) |
| SPKON-10 | P2 | Speaker modal layout (`div.dialog-modal` with fragment `/drafts/summit | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 base-card and modal as on adobe.com (no speaker-card or modal redesign) |
| SPKON-11 | P2 | Speaker modal close control `button.dialog-close` | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 base-card and modal as on adobe.com (no speaker-card or modal redesign) |
| SPKON-12 | P3 | Speaker modal accessibility details | Resolved: follow Milo C2, as on adobe.com | Milo modal already names the dialog from the bio heading (aria-label) and moves focus into it |
| SPKON-13 | P2 | S1 "Featured speakers" / S3 "Session speakers" (`rich-content` h2 `.he | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| SPKON-14 | P3 | Duplicate element IDs | Open: Milo C2 default | reopened: the inline-fragment id fix was removed from core Milo (PR #7308 review); needs an opt-in fragment flag in Milo. 36 duplicate heading ids, no visual effect |
| SPKON-15 | P3 | Modal role line content | Done | role line: the stray space before the comma removed (30 speaker bios) |
| SPON-01 | P2 | All `image-links` tiers (S1–S7) | Done | image-links: a short last row is centred under the tier heading (wrapping row of equal tiles) |
| SPON-02 | P2 | All `image-links` tiers | Resolved: follow Milo C2, as on adobe.com | content runs 1600px at 1920, as Milo C2 on adobe.com (design team 2026-12-16) |
| SPON-03 | P2 | Tier headings "Diamond" … "Engagement" (`.image-links-header h2`, no c | Resolved: Milo C2 type, as on adobe.com | tier headings keep the block type (no C4 tiers) |
| SPON-04 | P2 | `ul.image-links-container.parallax-stagger-ltr` (every tier) | Decided | the left-to-right logo stagger was added on request; kept |
| SPON-05 | P3 | `a.image-links-tile img` hover | Resolved: follow Milo C2, as on adobe.com | logo hover zoom kept (the source zooms logos 110%; Milo C2 cards zoom too) |
| SPON-06 | P2 | Logo artwork inside tiles | Open: content owner | consistent optical logo sizes need logos re-exported without baked-in padding |
| SPON-07 | P2 | Platinum tile "Publicis Sapient" | Done | Publicis Sapient tile links to publicissapient.com |
| SPON-08 | P2 | Diamond / Platinum image alt text | Done | alts Infosys Aster, TCS Interactive; Code and Theory is already fixed on the live site |
| SPON-09 | P3 | Hero h1 | Done | typographic apostrophe |
| SPONON-01 | P1 | S1 `media-split-hero` copy column | Done | light opener (Rich Content heading-1, center, narrow; nav-offset), body and outline CTA; eyebrow "Sponsors" is review copy (draft) |
| SPONON-02 | P2 | S1 hero (legacy template) | Done | light opener (Rich Content heading-1, center, narrow; nav-offset), body and outline CTA; eyebrow "Sponsors" is review copy (draft) |
| SPONON-03 | P2 | Hero CTA "Become a 2027 sponsor" | Done | the link is relative in the content |
| SPONON-04 | P2 | Page metadata | Open: content owner | title year and conference name: online-page framing (D12) |
| SPONON-05 | P2 | S2 `rich-content center narrow` h2 "2026 Sponsors" + first tier | Partly done | heading in its own section, first tier spacing-xs below it; the year (2026 Sponsors) is the content owner's (D12) |
| SPONON-06 | P2 | All 8 `image-links` tiers (Diamond 10, Experience 1, Platinum 9, Gold  | Done | image-links: a short last row is centred under the tier heading (wrapping row of equal tiles) |
| SPONON-07 | P2 | Gold tile "OneTrust" | Done | OneTrust tile links to onetrust.com (as on /sponsors) |
| SPONON-08 | P2 | S9 trailing `rich-content center narrow` "For more information, contac | Done | contact line in its own section (spacing-md); it already renders at body size (16/20) |
| ONLINE-01 | P2 | S2 "Adobe Summit Online at a glance." and S4 "Upgrade to the full Adob | Done | heading reveal done (Milo branch parallax-text-reveal); type stays Milo C2 (design team 2026-12-16); SPKON-13 intros centred |
| ONLINE-03 | P2 | S0 hero body "Adobe Summit Online offers livestreamed content…" (`p.bo | Resolved: Milo C2 type, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com; no Summit type overrides (h1 56 from 768, h2 32/48/56 at 768/1024/1440, measured equal on adobe.com C2 pages) |
| ONLINE-04 | P2 | S1 `three-up base-card-section`: Keynotes and Sneaks / Strategy Keynot | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| ONLINE-05 | P2 | S1 three-up and S3 two-up card regions | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: follow what Milo C2 renders on adobe.com (content runs 1600px at 1920, no 1200px cap) |
| ONLINE-06 | P2 | S3 `two-up grid-width-6` day cards (Tuesday, March 23 / Wednesday, Mar | Skipped (earlier decision) | removing grid-width-6 (2-up cards at 960px, design review round 1) |
| ONLINE-07 | P2 | S3 day cards stacked in one column | Done | Milo branch: stacked card grids keep their gap; 40px between rows at every width |
| ONLINE-08 | P3 | S1 and S3 base-card titles (`h3/h2.heading-5`) | Resolved: matches adobe.com | R3: the shared federal global navigation (federal/libs/global-navigation/dist/main.js) applies its own C2 token sheet (1441px tier) last, on adobe.com too, so Summit renders what adobe.com renders; per the design team decision no change (the event-libs token copy now also yields to Milo) |
| ONLINE-09 | P3 | S4 dark promo section (`section dark rounded-corners has-background`) | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| ONLINE-10 | P3 | S5 quote section (`section dark`) under the S4 rounded corners | Done | #000 background |
| ONLINE-11 | P3 | S4 dark section body and list ("Everything you get when you attend in  | Resolved: follow Milo C2, as on adobe.com | design team 2026-12-16: Milo C2 component behaviour as on adobe.com (grid columns, 22/32px radius tiers, dark text colour, card photo zoom, tabs, aside, marquee scrim/inset/video control, footer wordmark) |
| ONLINE-12 | P3 | S3 day-card titles | Done | day titles are h3 |
