/*
 * C2 summit-count-up (EMA POC): counts the big stat numbers of the Milo C2 base-cards in the same
 * section up from 0 when the section scrolls into view, like the summit.adobe.com attendee stats
 * ("95%" counts 0 -> 95 in ~1.5s, linear, once).
 *
 * Authoring: an empty `Summit Count Up` block in the section, after the stat cards (e.g.
 * `Base Card (heading-super)` cards whose heading is "95%"). The block itself renders nothing
 * (hidden, so it takes no grid cell in a `four-up` section). Targets: base-card headings with
 * `heading-super`; the first number in the heading is animated, text around it (%, +, $) is kept.
 * The authored value is what search engines, no-JS and reduced-motion users get; while counting,
 * the heading carries the final value as its accessible name.
 */

export const DURATION = 1500;
const NUMBER_RE = /^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/;
const TARGETS = '.base-card :is(h1, h2, h3, h4, h5, h6).heading-super, .base-card.heading-super .foreground > :is(h1, h2, h3, h4, h5, h6)';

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

export function countUp(el, stat, duration = DURATION) {
  return new Promise((resolve) => {
    const finalText = formatStat(stat, stat.value);
    el.setAttribute('aria-label', finalText);
    const start = performance.now();
    const step = (now) => {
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

  const run = () => {
    section.querySelectorAll(TARGETS).forEach((heading) => {
      const stat = parseStat(heading.textContent);
      if (stat && heading.children.length === 0) countUp(heading, stat);
    });
  };

  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    run();
  }, { threshold: 0.3 });
  observer.observe(section);
}
