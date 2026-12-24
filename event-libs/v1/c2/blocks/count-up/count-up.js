import { onElementDetached } from '../../utils/element-detached.js';

export const DURATION = 1500;
const NUMBER_RE = /^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/;
const H = ':is(h1, h2, h3, h4, h5, h6)';
// Milo base-card.js adds `.foreground` when it decorates, and Milo loads a section's blocks
// in parallel (utils.js processSection), so headings may be found before or after decoration.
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

const latestRunByHeading = new WeakMap();

function countingSpan(el, finalText) {
  const existing = el.querySelector(':scope > .count-up-number');
  if (existing) return existing;
  const number = document.createElement('span');
  number.className = 'count-up-number';
  number.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'count-up-label';
  label.textContent = finalText;
  el.replaceChildren(number, label);
  return number;
}

export function countUp(el, stat, duration = DURATION) {
  return new Promise((resolve) => {
    const finalText = formatStat(stat, stat.value);
    const run = {};
    latestRunByHeading.set(el, run);
    const number = countingSpan(el, finalText);
    const start = performance.now();
    const step = (now) => {
      if (latestRunByHeading.get(el) !== run || !el.isConnected) {
        resolve();
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      number.textContent = formatStat(stat, t < 1 ? Math.floor(stat.value * t) : stat.value);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    number.textContent = formatStat(stat, 0);
    requestAnimationFrame(step);
  });
}

export default function init(el) {
  el.hidden = true;
  const section = el.closest('.section') || el.parentElement;
  if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (!('IntersectionObserver' in window)) return;
  const stats = new Map();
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
  onElementDetached(el, () => observer.disconnect());
  if (stats.size || !('MutationObserver' in window)) return;
  const mutations = new MutationObserver(() => {
    scan();
    if (stats.size) mutations.disconnect();
  });
  mutations.observe(section, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  onElementDetached(el, () => mutations.disconnect());
}
