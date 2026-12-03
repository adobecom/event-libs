# media-split-hero

C2 page opener: media (looping video or picture) beside a coloured text panel with a heading, optional text and buttons. Use it when Milo C2 `split-hero` doesn't fit (that is a different block; names don't collide).

## Authoring

One row, two cells, in either order:

| Media Split Hero (media-end) |  |
| --- | --- |
| video: a Milo autoplay video link (`…/media_<hash>.mp4#_autoplay`) or a picture | `<h1>` heading, optional paragraph(s), optional button (`**[label](…#_button-fill)**`) |

- The video plays through Milo's own video handling (autoplay, loop, muted, pause button).
- Buttons are decorated with Milo `decorateButtons`.

## Options

| Option | Effect |
| --- | --- |
| `media-end` | From 1024px the media sits on the right (default: left). |

## Layout

- Side by side from 1024px; stacked below (media first).
- The media fills its half (`width` / `height` 100%).

First built for the Adobe Summit migration POC (online openers on `/na/faq/online`, `/na/sponsors/online`, `/na/speakers/online`).
