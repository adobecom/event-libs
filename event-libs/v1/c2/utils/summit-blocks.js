const PHOTO_TILE_VARIANTS = ['photo-tile', 'media-natural', 'media-portrait', 'featured-stacked'];

function replaceVariant(area, name, variant, replacement) {
  area.querySelectorAll(`div.${name}.${variant}`).forEach((block) => {
    const [first, ...options] = block.classList;
    if (first !== name || block.dataset.blockStatus) return;
    block.className = [replacement, ...options.filter((option) => option !== variant)].join(' ');
  });
}

export default function routeSummitBlocks(area, pathname = window.location.pathname) {
  if (!/^\/(?:drafts\/)?summit(?:\/|\.html$|$)/.test(pathname)) return;

  area.querySelectorAll('div.base-card').forEach((block) => {
    const [name, ...options] = block.classList;
    if (name !== 'base-card' || block.dataset.blockStatus) return;
    if (!PHOTO_TILE_VARIANTS.some((variant) => options.includes(variant))) {
      if (block.querySelectorAll('a[href]').length > 1) block.classList.add('card-inline-links');
      return;
    }
    block.className = ['photo-tile', ...options.filter((option) => option !== 'photo-tile')].join(' ');
  });
  replaceVariant(area, 'tabs', 'fit', 'fit-tab');
  replaceVariant(area, 'logo-ticker', 'pictures', 'picture-ticker');
}
