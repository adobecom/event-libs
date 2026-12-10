// Based on the event's RSVP jobTitle choices, plus photography and sales profiles.
const professions = [
  [/^(art or creative director|art director|creative director)$/, 'Art and Creative Directors'],
  [/^animator$/, 'Animators'],
  [/^(artist\s*\/\s*illustrator|artist|illustrator)$/, 'Artists and Illustrators'],
  [/^hobbyist$/, 'Hobbyists'],
  [/^graphic designer$/, 'Graphic Designers'],
  [/^ui\s*\/\s*ux designer$/, 'UI / UX Designers'],
  [/^(designer - other|designer)$/, 'Designers'],
  [/^multidisciplinary \(print\/layout, web, mobile\)$/, 'Multidisciplinary Designers'],
  [/^filmmaker$/, 'Filmmakers'],
  [/^motion graphics\/visual effect artist$/, 'Motion Graphics and Visual Effects Artists'],
  [/^ai developer$/, 'AI Developers'],
  [/\bphotographer\b/, 'Photographers'],
  [/\bsales(person)?\b/, 'Sales Professionals'],
];

export default function getProfession(jobTitle) {
  if (typeof jobTitle !== 'string') return null;
  const normalized = jobTitle.trim().replace(/\s+/g, ' ').toLowerCase();
  return professions.find(([pattern]) => pattern.test(normalized))?.[1] || null;
}
