# quote-mosaic

C2 quote beside a mosaic of photo columns that drift past each other while the section scrolls.

## Authoring

| Quote Mosaic |  |  |
| --- | --- | --- |
| heading = quote (may start with “), paragraph(s) = attribution | | |
| column 1 photos | column 2 photos | column 3 photos |

- Photos are decorative (empty alt). Each column repeats its first photo at the end so moving columns never show a gap.
- Put it in a section with `style: dark` for light text on dark.

## Layout

- Below 576px: quote above 2 photo columns; from 576px: 3 columns; from 768px: quote beside 2 columns; from 1024px: quote beside 3 columns.
- From 1024px the columns move vertically with scroll (column 1 up, column 2 down, column 3 up from a lower start).
- Static, staggered layout below 1024px and with reduced motion.

First built for the Adobe Summit migration POC (`/na/agenda`, `/na/summit-online`).
