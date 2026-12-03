# media-split-hero

A page opener with a video or picture beside a coloured text panel. It's a different block from Milo C2 `split-hero`.

## Authoring

One row with two cells, in either order:

| Cell | Content |
|---|---|
| Media | A Milo autoplay video link (`…/media_<hash>.mp4#_autoplay`) or a picture |
| Text | An `h1` heading, optional text and an optional button (e.g. `**[label](…#_button-fill)**`) |

## Options

| Option | Effect |
|---|---|
| `media-end` | Puts the media on the right from 1024px (the default is the left) |

## Layout

- Side by side from 1024px.
- Stacked below 1024px, with the media first.
- The video plays through Milo (autoplay, loop, muted, pause button).

First used on the Adobe Summit online pages.
