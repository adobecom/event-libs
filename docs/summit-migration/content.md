# Content

Keep structures lean and use mostly default content ([David's Model](https://www.aem.live/docs/davidsmodel)).

| Topic | Rule |
|---|---|
| Text | Keep the source text exactly. |
| Links | Make links relative when the target page is migrated. Otherwise keep the absolute `https://summit.adobe.com/…` link. |
| Images | Store them in DA with the page. Keep the source alt text, or add descriptive alt text. |
| Metadata | Every page has a `Metadata` block with title, description, image and `foundation \| c2`. |
| Sections | Use `Section Metadata` → `style` for layout and look; see [blocks.md](blocks.md). |
| Page variants (`/online/` etc.) | Reuse the parent page's structure; only the text and images change. |
| Dynamic content (sessions, registration) | Don't fake it. Import what the page shows and list the rest as a gap. |
| Fragments | Put repeated content in `/summit/fragments/` and include it with Milo `fragment`. |

## Videos

1. Upload the mp4 to `/drafts/summit/media/` (where the Summit videos are) and preview it.
2. The preview redirects to `media_<hash>.mp4`. Link that address, with the URL as the link text: `https://main--da-bacom-events--adobecom.aem.page/drafts/summit/media/media_<hash>.mp4`.
3. Add `#_autoplay` for background or looping videos.

Milo only plays `media_*.mp4` links on a trusted host. `content.da.live` links don't play. If the file changes, preview it again and update the `media_` name.
