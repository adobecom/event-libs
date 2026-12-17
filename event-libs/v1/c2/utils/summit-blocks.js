const PHOTO_TILE_VARIANTS = ['photo-tile', 'media-natural', 'media-portrait', 'featured-stacked'];

export default function routeSummitBlocks(area, pathname = window.location.pathname) {
  if (!/^\/(?:drafts\/)?summit(?:\/|\.html$|$)/.test(pathname)) return;

  area.querySelectorAll('div.base-card').forEach((block) => {
    const [name, ...options] = block.classList;
    if (name !== 'base-card' || block.dataset.blockStatus) return;
    if (!PHOTO_TILE_VARIANTS.some((variant) => options.includes(variant))) return;
    block.className = ['photo-tile', ...options.filter((option) => option !== 'photo-tile')].join(' ');
  });
}
