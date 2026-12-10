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

const peerGroups = {
  'Art and Creative Directors': {
    role: 'creative director',
    specialties: ['Brand creative director', 'Art director', 'Digital creative director', 'Campaign art director'],
    bio: 'Bringing creative teams and visual stories together. Here to exchange ideas on creative direction.',
    interests: ['Creative direction', 'Brand strategy', 'Visual storytelling'],
  },
  Animators: {
    role: 'animator',
    specialties: ['Character animator', '2D animator', '3D animator', 'Motion animator'],
    bio: 'Bringing characters and ideas to life through movement. Looking to share animation workflows and inspiration.',
    interests: ['Animation', 'Character design', 'Storyboarding'],
  },
  'Artists and Illustrators': {
    role: 'artist',
    specialties: ['Digital illustrator', 'Concept artist', 'Editorial illustrator', 'Visual artist'],
    bio: 'Exploring new ways to tell stories through art. Here to trade illustration techniques and creative inspiration.',
    interests: ['Illustration', 'Drawing', 'Digital art'],
  },
  Hobbyists: {
    role: 'hobbyist',
    specialties: ['Creative hobbyist', 'Digital art hobbyist', 'Design hobbyist', 'Multimedia hobbyist'],
    bio: 'Making time to try new creative projects. Looking to learn together and share what we discover.',
    interests: ['Personal projects', 'Creative exploration', 'Learning'],
  },
  'Graphic Designers': {
    role: 'graphic designer',
    specialties: ['Brand identity designer', 'Editorial graphic designer', 'Digital graphic designer', 'Packaging graphic designer'],
    bio: 'Turning ideas into clear, expressive visual communication. Here to exchange graphic design ideas and meet collaborators.',
    interests: ['Typography', 'Brand identity', 'Graphic design'],
  },
  'UI / UX Designers': {
    role: 'UI / UX designer',
    specialties: ['Product UI designer', 'UX designer', 'Interaction designer', 'Design systems designer'],
    bio: 'Designing useful, thoughtful digital experiences. Looking to exchange research and interface design practices.',
    interests: ['User research', 'Interaction design', 'Design systems'],
  },
  Designers: {
    role: 'designer',
    specialties: ['Visual designer', 'Brand designer', 'Digital designer', 'Communication designer'],
    bio: 'Solving problems through thoughtful design. Here to compare processes and find creative collaborators.',
    interests: ['Design thinking', 'Visual communication', 'Creative collaboration'],
  },
  'Multidisciplinary Designers': {
    role: 'multidisciplinary designer',
    specialties: ['Print and layout designer', 'Web designer', 'Mobile designer', 'Multidisciplinary designer'],
    bio: 'Connecting ideas across print, web, and mobile. Looking to share cross-disciplinary design approaches.',
    interests: ['Print and layout', 'Web design', 'Mobile experiences'],
  },
  Filmmakers: {
    role: 'filmmaker',
    specialties: ['Documentary filmmaker', 'Independent filmmaker', 'Short-film director', 'Commercial filmmaker'],
    bio: 'Telling stories through moving images. Here to exchange filmmaking ideas and meet collaborators.',
    interests: ['Cinematography', 'Editing', 'Film storytelling'],
  },
  'Motion Graphics and Visual Effects Artists': {
    role: 'motion graphics artist',
    specialties: ['Motion graphics artist', 'Visual effects artist', 'Compositing artist', 'Motion designer'],
    bio: 'Combining movement and visual effects to build memorable stories. Looking to share motion and compositing techniques.',
    interests: ['Motion graphics', 'Visual effects', 'Compositing'],
  },
  'AI Developers': {
    role: 'AI developer',
    specialties: ['Generative AI developer', 'Creative AI developer', 'Machine learning developer', 'AI application developer'],
    bio: 'Building useful tools with AI. Here to compare development workflows and explore responsible creative applications.',
    interests: ['Generative AI', 'Machine learning', 'Creative tools'],
  },
  Photographers: {
    role: 'photographer',
    specialties: ['Portrait photographer', 'Street photographer', 'Landscape photographer', 'Event photographer'],
    bio: 'Finding stories through light and composition. Here to exchange photography techniques and meet collaborators.',
    interests: ['Photography', 'Composition', 'Lightroom'],
  },
  'Sales Professionals': {
    role: 'sales professional',
    specialties: ['Sales representative', 'Account executive', 'Sales consultant', 'Business development specialist'],
    bio: 'Building relationships and helping customers find the right solutions. Here to exchange sales practices and make connections.',
    interests: ['Customer relationships', 'Consultative selling', 'Business development'],
  },
};

const neutralPeers = {
  role: 'circle member',
  specialties: ['Event attendee', 'Event attendee', 'Event attendee', 'Event attendee'],
  bio: 'Here to share ideas, learn something new, and meet fellow attendees.',
  interests: ['Learning', 'Collaboration', 'Networking'],
};

export function getPeerDetails(profession, index) {
  const group = Object.hasOwn(peerGroups, profession) ? peerGroups[profession] : neutralPeers;
  return {
    specialty: group.specialties[index],
    bio: group.bio,
    interests: group.interests,
    followLabel: `Follow ${group.role}`,
  };
}

export default function getProfession(jobTitle) {
  if (typeof jobTitle !== 'string') return null;
  const normalized = jobTitle.trim().replace(/\s+/g, ' ').toLowerCase();
  return professions.find(([pattern]) => pattern.test(normalized))?.[1] || null;
}
