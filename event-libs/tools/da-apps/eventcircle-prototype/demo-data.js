export const DEMO_EVENT_ID = '628f64fd-624f-4a7a-97f8-ad228d811d7e';

// Fictional people and conversations for the San Jose walkthrough; never written to ESP.
export const demoEvent = {
  id: DEMO_EVENT_ID,
  source: 'https://main--da-events--adobecom.aem.live/drafts/esp-dev/qe-dme-test-series/create-now-portland-design-month/san-jose/ca/us/2027-01-01',
  title: 'Create Now: Portland Design Month',
  date: 'January 1, 2027',
  venue: 'Adobe World Headquarters',
  address: '345 Park Ave, San Jose, CA 95110, USA',
};

export const demoPeers = [
  {
    id: 'jamie', name: 'Jamie Chen', location: 'San Jose, California',
    specialty: 'Senior graphic designer',
    bio: 'I have spent eight years building brand identities and typography systems. I am attending the San Jose event and would love to meet designers starting their careers. Bring a portfolio question and say hello.',
    interests: ['Brand identity', 'Typography', 'Portfolio mentoring'],
    attendance: 'Registered attendee',
    experience: '8 years in graphic design',
  },
  { id: 'sam', name: 'Sam Rivera', location: 'San Francisco, California' },
  { id: 'alex', name: 'Alex Park', location: 'San Jose, California' },
  { id: 'riley', name: 'Riley Kim', location: 'Oakland, California' },
];

export function seedDemoPosts() {
  return [
    {
      id: 'san-jose-meet-jamie', author: 'Jamie Chen',
      title: 'Who is coming to San Jose on January 1?',
      body: 'I am registered for the event at Adobe World Headquarters. I have worked in graphic design for eight years, mainly on brand identity and typography. If this is your first design event, say hello here. I would be happy to meet and compare notes.',
      replies: [
        { author: 'Sam Rivera', body: 'I am going too! I would love to hear how you approach a new brand identity project.' },
        { author: 'Jamie Chen', body: 'Start with the audience and the problem, then explore the visual direction. Let us talk about it at the event.' },
      ],
    },
    {
      id: 'san-jose-portfolio', author: 'Sam Rivera',
      title: 'What should a beginner include in a first design portfolio?',
      body: 'I am putting together my first portfolio. Is it better to show lots of finished pieces or a few projects with the process explained?',
      replies: [
        { author: 'Jamie Chen', body: 'Choose two or three thoughtful projects. Explain the brief, your audience, the ideas you explored, and why you chose the final direction. Personal projects count too.' },
        { author: 'Riley Kim', body: 'Showing an early sketch next to the final design helped me explain my decisions more clearly.' },
      ],
    },
    {
      id: 'san-jose-first-event', author: 'Riley Kim',
      title: 'First design event? You are not coming alone.',
      body: 'If you are new to design or attending on your own, introduce yourself. What are you hoping to learn in San Jose?',
      replies: [
        { author: 'Jamie Chen', body: 'Experienced designers are still learning too. I am happy to chat about typography, brand systems, and getting started in the industry.' },
      ],
    },
  ].map((post) => ({
    ...post, event: DEMO_EVENT_ID, scope: 'event', own: false, hidden: false,
    replies: post.replies.map((reply) => ({ ...reply, own: false })),
  }));
}
