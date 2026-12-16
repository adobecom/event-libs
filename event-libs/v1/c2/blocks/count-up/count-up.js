/*
 * C2 count-up: counts the big stat numbers of the Milo C2 base-cards in the same
 * section up from 0 when the section scrolls into view, like the summit.adobe.com attendee stats
 * ("95%" counts 0 -> 95 in ~1.5s, linear). As on the source, every number counts again each time it
 * comes back into view (it starts as soon as any of it is visible) and keeps its final value while
 * out of view.
 *
 * Authoring: an empty `Count Up` block in the section, after the stat cards (e.g.
 * `Base Card (heading-super)` cards whose heading is "95%"). The block itself renders nothing
 * (hidden, so it takes no grid cell in a `four-up` section). Targets: base-card headings with
 * `heading-super`; the first number in the heading is animated, text around it (%, +, $) is kept.
 * The authored value is what search engines, no-JS and reduced-motion users get; while counting,
 * the heading carries the final value as its accessible name.
 */

export const DURATION = 1500;
const NUMBER_RE = /^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/;
const H = ':is(h1, h2, h3, h4, h5, h6)';
// Stat headings, before or after Milo decorates the base-card (decoration adds `.foreground` to
// the text cell; Count Up can load first, as Milo loads a section's blocks in parallel).
const TARGETS = [
  `.base-card ${H}.heading-super`,
  `.base-card.heading-super .foreground > ${H}`,
  `.base-card.heading-super > div > div > ${H}`,
].join(', ');

export function parseStat(text) {
  const match = (text || '').trim().match(NUMBER_RE);
  if (!match) return null;
  const [, prefix, raw, suffix] = match;
  return {
    prefix,
    suffix,
    value: parseFloat(raw.replace(/,/g, '')),
    decimals: (raw.split('.')[1] || '').length,
    grouped: raw.includes(','),
  };
}

export function formatStat(stat, value) {
  const fixed = value.toFixed(stat.decimals);
  const number = stat.grouped
    ? Number(fixed).toLocaleString('en-US', {
      minimumFractionDigits: stat.decimals,
      maximumFractionDigits: stat.decimals,
    })
    : fixed;
  return `${stat.prefix}${number}${stat.suffix}`;
}

// latest run per heading: a run started while another is still counting replaces it
const runs = new WeakMap();

export function countUp(el, stat, duration = DURATION) {
  return new Promise((resolve) => {
    const finalText = formatStat(stat, stat.value);
    const run = {};
    runs.set(el, run);
    el.setAttribute('aria-label', finalText);
    const start = performance.now();
    const step = (now) => {
      if (runs.get(el) !== run) {
        resolve();
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      el.textContent = formatStat(stat, t < 1 ? Math.floor(stat.value * t) : stat.value);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        el.removeAttribute('aria-label');
        resolve();
      }
    };
    el.textContent = formatStat(stat, 0);
    requestAnimationFrame(step);
  });
}

export default function init(el) {
  el.hidden = true;
  const section = el.closest('.section') || el.parentElement;
  if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (!('IntersectionObserver' in window)) return;
  const stats = new Map();
  // Each entry into view (re)starts that number's count; leaving the view changes nothing.
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && stats.has(entry.target)) countUp(entry.target, stats.get(entry.target));
    });
  }, { threshold: 0 });
  const scan = () => {
    section.querySelectorAll(TARGETS).forEach((heading) => {
      if (stats.has(heading) || heading.children.length) return;
      const stat = parseStat(heading.textContent);
      if (!stat) return;
      stats.set(heading, stat);
      observer.observe(heading);
    });
  };
  scan();
  if (stats.size || !('MutationObserver' in window)) return;
  // Nothing to count yet: the stat cards may not be in place or decorated. Scan again when the
  // section changes, until the first stats are found.
  const mutations = new MutationObserver(() => {
    scan();
    if (stats.size) mutations.disconnect();
  });
  mutations.observe(section, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
}
