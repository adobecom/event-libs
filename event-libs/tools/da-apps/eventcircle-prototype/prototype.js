// Three event-page UI studies on one route (?variant=A/B/C). Throwaway, in-memory only.
import { createTag } from '../../../v1/utils/utils.js';
import createSwitcher, { variants } from './switcher.js';
import { PREVIEW_BRANCH, PREVIEW_HOST } from '../../../v1/features/eventcircle-prototype/preview.js';

const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const params = new URLSearchParams(window.location.search);
const branchPreview = window.location.hostname === `${PREVIEW_BRANCH}--event-libs--adobecom.aem.live`
  && params.get('eventcircle') === 'prototype';
const enabled = local || branchPreview;
const embedded = enabled && params.get('embedded') === '1';
const parentOrigin = local ? window.location.origin : `https://${PREVIEW_HOST}`;
const root = document.querySelector('#prototype');
const hostEvent = {
  id: 'test-circle',
  source: 'https://main--da-events--adobecom.aem.live/drafts/strata/dme-create-now-dev-space/test-circle/bucuresti/ro/2026-12-10',
  title: 'Test circle',
  date: 'December 10-11, 2026',
  timezone: 'America/Los_Angeles',
  venue: 'ParkLake Shopping Center',
  address: 'Str. Liviu Rebreanu 4, 031749 Bucure\u0219ti, Romania',
};
const events = [
  {
    id: hostEvent.id, title: hostEvent.title, subtitle: 'DME Create Now Dev Space',
    product: 'Creative Cloud', date: hostEvent.date, status: 'Before, during, and beyond the event',
    initials: 'Tc', color: 'max', members: 24, location: 'Bucharest, Romania',
    description: 'Meet fellow creatives before Test circle. Keep sharing long after you leave ParkLake.',
    topic: 'Who is coming to Test circle in Bucharest?',
  },
  {
    id: 'summit', title: 'Experience Makers', subtitle: 'Build experiences that connect',
    product: 'Experience Cloud', date: 'Jan 19, 2027', status: 'Coming up',
    initials: 'Ex', color: 'summit', members: 126, location: 'Online workshop',
    description: 'Meet the people turning customer insights into better experiences.',
    topic: 'Which customer journey would you rethink?',
  },
  {
    id: 'express', title: 'Make it with Express', subtitle: 'Small ideas. Big creative energy.',
    product: 'Adobe Express', date: 'Jan 28, 2027', status: 'Coming up',
    initials: 'Ex', color: 'express', members: 84, location: 'Online creative lab',
    description: 'A hands-on space to learn, make, and keep creating together.',
    topic: 'Share your favorite shortcut for social content.',
  },
];
const scopes = [
  { id: 'event', name: 'The main circle', type: 'Event', detail: 'Meet the people joining you at the event.', members: 24 },
  { id: 'session', name: 'Creative workflows', type: 'Session', detail: 'An example session circle, not a published agenda item.', members: 12 },
  { id: 'workshop', name: 'Made together', type: 'Workshop', detail: 'An example workshop space for sharing work in progress.', members: 8 },
];

function seed() {
  return {
    event: hostEvent.id, scope: 'event', role: 'attendee', identity: 'profile', retention: '6',
    product: 'All products', query: '', joined: new Set(), reports: [],
    composer: { title: '', body: '' }, replies: {}, showComposer: false,
    posts: events.flatMap((event) => scopes.map((scope, index) => ({
      id: `${event.id}-${scope.id}-seed`, event: event.id, scope: scope.id,
      author: ['Jamie Chen', 'Sam Rivera', 'Alex Park'][index], own: false,
      title: index === 0 ? event.topic : ['','A little experiment from the session','Looking for a creative feedback buddy'][index],
      body: index === 0
        ? 'What would you love to learn or share at this event? Introduce yourself, find someone with a shared interest, and keep the conversation going afterward.'
        : 'Sharing a work-in-progress is always easier with a circle. What is one thing you are trying this week?',
      replies: index === 0 ? [{ author: 'Riley Kim', body: 'I am exploring this too! Happy to compare approaches.', own: false }] : [],
      hidden: false,
    }))),
  };
}

let state = seed();
let variant = Object.hasOwn(variants, new URLSearchParams(window.location.search).get('variant'))
  ? new URLSearchParams(window.location.search).get('variant') : 'A';
let sequence = 0;
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const selectedEvent = () => events.find((event) => event.id === state.event);
const circleKey = () => `${state.event}-${state.scope}`;
const registered = () => state.role !== 'visitor' && state.event === hostEvent.id;
const member = () => registered() && state.joined.has(circleKey());
const displayName = () => (state.identity === 'profile' ? 'Morgan Lee' : 'Circle member 014');
const visiblePosts = () => state.posts.filter((post) => post.event === state.event
  && post.scope === state.scope && !post.hidden);
const button = (label, action, attrs = '', style = 'secondary') => `<button class="button ${style}" data-action="${action}" ${attrs}>${label}</button>`;
const badge = (event) => `<span class="event-mark ${event.color}" aria-hidden="true">${event.initials}</span>`;
const avatar = (name, small = false) => `<span class="avatar ${small ? 'small' : ''}" aria-hidden="true">${escape(name.split(' ').map((word) => word[0]).slice(0, 2).join(''))}</span>`;

function notice(message) {
  document.querySelector('#notice').textContent = message;
}

function eventHost() {
  return `<section class="event-host" aria-label="Test circle event page preview">
    <div class="host-source"><span>LOCAL PREVIEW OF YOUR TEST EVENT</span><a href="${hostEvent.source}" target="_blank" rel="noopener noreferrer">Open original event page &nearr;</a></div>
    <nav class="host-breadcrumbs" aria-label="Breadcrumb"><a href="${hostEvent.source}" target="_blank" rel="noopener noreferrer">Adobe Events</a><span aria-hidden="true">/</span><span>${hostEvent.title}</span></nav>
    <div class="host-overview" id="event-overview">
      <div class="host-event-copy"><p class="eyebrow">DME CREATE NOW DEV SPACE / BUCHAREST</p><h1>${hostEvent.title}</h1>
        <p class="host-date">${hostEvent.date} &nbsp; &middot; &nbsp; In person</p>
        <p>${hostEvent.venue}<br>${hostEvent.address}</p>
        <div class="host-rsvp">${button('RSVP now', 'rsvp', '', 'primary')}<span>Demo RSVP only.<br>No registration is submitted.</span></div>
        <p class="source-note">Dates from the event metadata. Source timezone: ${hostEvent.timezone}; the venue is in Bucharest.</p>
      </div>
      <aside class="rsvp-circle-teaser" aria-label="Your RSVP comes with a circle">
        <span class="teaser-icon" aria-hidden="true">&#9678;</span><p class="eyebrow">ONE EVENT. CONNECTIONS THAT CONTINUE.</p>
        <h2>Your ticket is just<br>the beginning.</h2><p>Don't just attend Test circle. Find your people.</p>
        <ul><li>Meet creatives who share your interests.</li><li>Swap ideas, ask questions, and get peer help.</li><li>Keep learning together after the event.</li></ul>
        <div class="teaser-people"><span class="avatar-stack">${['Jamie Chen', 'Sam Rivera', 'Alex Park'].map((name) => avatar(name, true)).join('')}</span><span>A preview of your future circle<br><small>Illustrative profiles, not real attendees</small></span></div>
        ${button('Explore the event circle &rarr;', 'explore-circle', '', 'primary')}
        <span class="small-note">For registered attendees &middot; joining is optional</span>
      </aside>
    </div>
    <section class="host-venue" id="venue" aria-label="Event venue"><div><p class="eyebrow">VENUE</p><h2>${hostEvent.venue}</h2><p>${hostEvent.address}</p><span>Venue content from your supplied event page</span></div>
      <img src="eventcircle-prototype/venue-map.png" alt="Street map showing ParkLake Shopping Center in Bucharest" width="600" height="400"></section>
  </section>`;
}

function filters() {
  return `<form class="discovery-filters" id="discovery">
    <label class="search-label"><span>Find an event or idea</span>
      <input type="search" name="query" placeholder="Search events, products, ideas..." value="${escape(state.query)}">
    </label>
    <label><span>Product</span><select name="product">
      ${['All products', ...events.map((event) => event.product)].map((product) => `<option ${state.product === product ? 'selected' : ''}>${product}</option>`).join('')}
    </select></label>
    <button class="button secondary" type="submit">Find events</button>
  </form>`;
}

function discovery(compact = false) {
  const found = events.filter((event) => (state.product === 'All products' || state.product === event.product)
    && `${event.title} ${event.product} ${event.subtitle} ${event.topic}`.toLowerCase().includes(state.query.toLowerCase()));
  return `<section class="discovery ${compact ? 'compact' : ''}" aria-label="Discover events">
    <div class="section-heading"><div><p class="eyebrow">Good things start with a shared interest</p><h2>Find your next circle.</h2></div>
      <span class="muted">${found.length} demo events</span></div>
    ${filters()}<div class="event-list">${found.length ? found.map((event) => `
      <button class="event-result ${state.event === event.id ? 'selected' : ''}" data-action="event" data-id="${event.id}" aria-pressed="${state.event === event.id}">
        ${badge(event)}<span class="event-copy"><span class="eyebrow">${escape(event.product)} &middot; ${event.status}</span>
        <strong>${event.title}</strong><span>${event.date}</span></span><span class="event-arrow" aria-hidden="true">&nearr;</span>
      </button>`).join('') : '<p class="empty">No events match. Try another product or clear your search.</p>'}</div>
  </section>`;
}

function hero(editorial = false) {
  const event = selectedEvent();
  return `<section class="hero ${event.color} ${editorial ? 'editorial' : ''}">
    <div class="hero-copy"><p class="eyebrow">ADOBE EVENTS / ${event.title.toUpperCase()}</p>
      <div class="hero-tag"><span class="live-dot"></span>${event.status}</div>
      <h2>${editorial ? 'Find your event.<br>Meet your circle.' : 'One shared event.<br>A whole new circle.'}</h2>
      <p>${editorial ? 'A shared moment can become a lasting connection. Discover what comes next, together.' : event.description}</p>
      <div class="hero-footer"><span>${event.date} &nbsp; / &nbsp; ${event.location}</span>
      <a class="button light" href="#community">Explore the community <span aria-hidden="true">&searr;</span></a></div>
    </div>
    <div class="orbital-art" aria-hidden="true"><div class="orbit one"></div><div class="orbit two"></div><div class="orbit three"></div>
      <span class="art-label">Ideas grow<br><b>in good company.</b></span><span class="art-dot first"></span><span class="art-dot second"></span></div>
  </section>`;
}

function circles(vertical = false) {
  return `<section class="circle-section ${vertical ? 'vertical' : ''}" aria-label="Attendee circles">
    <div class="section-heading"><div><p class="eyebrow">Your people, in one place</p><h2>Pick up where you left off.</h2></div>
    <span class="muted">Registered-attendee spaces</span></div>
    <div class="circle-list">${scopes.map((scope, index) => `<button class="circle ${state.scope === scope.id ? 'active' : ''}" data-action="scope" data-id="${scope.id}" aria-pressed="${state.scope === scope.id}">
      <span class="scope-icon" aria-hidden="true">${['&#9678;', '&#10035;', '&#10022;'][index]}</span>
      <span class="eyebrow">${scope.type} circle</span><strong>${scope.name}</strong><span>${scope.detail}</span>
      <span class="circle-bottom">${scope.members} demo members <span aria-hidden="true">&rarr;</span></span>
    </button>`).join('')}</div>
  </section>`;
}

function community() {
  const event = selectedEvent();
  const scope = scopes.find((item) => item.id === state.scope);
  const canPost = member();
  return `<section class="community" id="community" aria-label="Circle discussion">
    <div class="community-heading"><div><p class="eyebrow">${event.title} / ${scope.type} circle</p>
      <h2>${scope.name}</h2><p class="muted">A little curiosity goes a long way.</p></div>
      ${button(canPost ? 'Leave circle' : 'Join circle', 'join', '', canPost ? 'secondary' : 'primary')}</div>
    <div class="membership ${canPost ? 'is-member' : ''}"><span class="live-dot"></span>
      ${canPost ? `You're in. Posting as <strong>${displayName()}</strong>.` : registered()
    ? 'Demo registration found for Test circle. Join to post and reply.'
    : 'Read-only preview. This simulated profile is not registered for this event; joining and posting are restricted.'}
    </div>
    <div class="feed-toolbar"><strong>${visiblePosts().length} conversations</strong>
      ${button('Start a conversation', 'compose', canPost ? '' : 'disabled', 'primary')}</div>
    ${state.showComposer && canPost ? `<form class="composer" id="compose">
      <h3>Something on your mind?</h3><p class="muted">Be curious, kind, and generous with what you know.</p>
      <label>Conversation title<input name="title" maxlength="120" required value="${escape(state.composer.title)}" placeholder="Ask a question or share an idea"></label>
      <label>Your message<textarea name="body" maxlength="2000" rows="3" required placeholder="Give your circle a little context...">${escape(state.composer.body)}</textarea></label>
      <div class="form-footer"><span class="muted">Posting as ${displayName()}</span>${button('Cancel', 'cancel-compose')}<button class="button primary">Post conversation</button></div>
    </form>` : ''}
    <div class="posts">${visiblePosts().map((post) => {
    const author = post.own ? displayName() : post.author;
    const report = state.reports.find((item) => item.postId === post.id && item.status === 'pending');
    return `<article class="post" id="post-${post.id}">
      <div class="post-author">${avatar(author)}<div><strong>${escape(author)}</strong><span class="muted">${post.own ? 'You &middot; Just now' : 'Demo attendee &middot; 2 days ago'}</span></div><span class="post-category">Shared learning</span></div>
      <h3>${escape(post.title)}</h3><p class="post-body">${escape(post.body)}</p>
      <div class="post-actions"><span>${post.replies.length} ${post.replies.length === 1 ? 'reply' : 'replies'}</span>
        ${button(report ? 'Reported - awaiting review' : 'Report to moderator', 'report', `data-id="${post.id}" ${report ? 'disabled' : ''}`, 'text-button')}</div>
      <div class="replies">${post.replies.map((reply) => `<div class="reply">${avatar(reply.own ? displayName() : reply.author, true)}<div><strong>${escape(reply.own ? displayName() : reply.author)}</strong><p>${escape(reply.body)}</p></div></div>`).join('')}</div>
      ${canPost ? `<form class="reply-form" data-post="${post.id}"><label class="sr-only" for="reply-${post.id}">Reply to ${escape(post.title)}</label>
        <input id="reply-${post.id}" name="reply" required maxlength="1000" placeholder="Add to the conversation..." value="${escape(state.replies[post.id] || '')}">
        <button class="button secondary">Reply</button></form>` : ''}
    </article>`;
  }).join('') || '<p class="empty">A fresh start. Be the first to share something with this circle.</p>'}</div>
  </section>`;
}

function sidebar() {
  return `<aside class="community-aside"><section class="people-panel"><p class="eyebrow">Better, together</p><h3>Your next connection<br>starts with hello.</h3>
    <div class="avatar-stack">${['Jamie Chen', 'Sam Rivera', 'Alex Park', 'Riley Kim'].map((name) => avatar(name)).join('')}<span>+${selectedEvent().members - 4}</span></div>
    <p>Designers, makers, and curious minds. People who get what you're into.</p><span class="small-note">Illustrative members, not real attendee profiles.</span></section>
    <section class="guidelines"><h3>A circle worth coming back to.</h3><p>Share what helped. Make room for different perspectives. No spam, pitches, or personal attacks.</p>
      <p>See something off? Report a conversation for simulated review.</p></section>
    <section class="retention-note"><span class="eyebrow">An open design question</span><h3>Keep the spark alive.</h3>
      <p>This demo shows an example <strong>${state.retention}-month</strong> post-event community window. The actual retention policy is undecided. No expiry is enforced.</p></section></aside>`;
}

function moderation() {
  const pending = state.reports.filter((report) => report.status === 'pending');
  return `<section class="moderation" id="moderation"><div class="section-heading"><div><p class="eyebrow">Healthy conversations, shared responsibility</p><h2>Community care</h2></div><span class="count">${pending.length} pending</span></div>
    <p class="muted">Simulation only. Reports do not hide content automatically. Change the demo role to Moderator to review.</p>
    ${state.role === 'moderator' ? `<div class="review-list">${pending.length ? pending.map((report) => {
    const post = state.posts.find((item) => item.id === report.postId);
    return `<article class="review-item"><div><span class="eyebrow">${events.find((event) => event.id === post.event).title} / ${post.scope} circle</span>
        <h3>${escape(post.title)}</h3><p>${escape(post.body)}</p><p><strong>Reason:</strong> ${escape(report.reason)}</p></div>
        <div>${button('Remove conversation', 'remove', `data-id="${report.postId}"`, 'danger')}${button('Keep conversation', 'keep', `data-id="${report.postId}"`)}</div></article>`;
  }).join('') : '<p class="empty">All caught up. No conversations need review.</p>'}</div>` : '<p class="role-gate">Moderator controls are unavailable in this simulated role.</p>'}
  </section>`;
}

function controls() {
  return `<section class="demo-controls" aria-label="Prototype controls"><div><strong>Try the experience</strong><span>Local simulation &middot; resets on reload</span></div>
    <label>Demo role<select id="role"><option value="attendee" ${state.role === 'attendee' ? 'selected' : ''}>Test circle attendee (demo)</option><option value="visitor" ${state.role === 'visitor' ? 'selected' : ''}>Non-attendee visitor</option><option value="moderator" ${state.role === 'moderator' ? 'selected' : ''}>Moderator (simulated)</option></select></label>
    <label>Display identity<select id="identity"><option value="profile" ${state.identity === 'profile' ? 'selected' : ''}>Demo Adobe ID profile</option><option value="alias" ${state.identity === 'alias' ? 'selected' : ''}>Semi-anonymous alias</option></select></label>
    <label>Example window<select id="retention"><option value="3" ${state.retention === '3' ? 'selected' : ''}>3 months (example)</option><option value="6" ${state.retention === '6' ? 'selected' : ''}>6 months (example)</option></select></label>
    ${button('Reset demo', 'reset', '', 'text-button')}</section>`;
}

function statePanel() {
  const snapshot = {
    variant: `${variant} - ${variants[variant]}`, hostPage: hostEvent.source,
    selectedEvent: state.event, selectedCircle: state.scope,
    simulatedRole: state.role, simulatedRegistration: registered(), identity: displayName(),
    joinedCircles: [...state.joined], canPostInSelectedCircle: member(),
    discovery: { product: state.product, search: state.query }, exampleRetentionMonths: Number(state.retention),
    expiryEnforced: false, conversationDraft: state.composer, replyDrafts: state.replies,
    conversations: state.posts.map((post) => ({
      id: post.id, author: post.own ? displayName() : post.author, title: post.title, body: post.body,
      replies: post.replies.map((reply) => ({ author: reply.own ? displayName() : reply.author, body: reply.body })),
      hidden: post.hidden,
    })),
    reports: state.reports,
  };
  return `<details class="state-panel"><summary>Under the hood &middot; live demo state (${variant})</summary>
    <p>In-memory data only. No sign-in, API calls, analytics, persistence, real identity protection, or server-side enforcement.</p><pre>${escape(JSON.stringify(snapshot, null, 2))}</pre></details>`;
}

export function VariantA() {
  return `${hero()}${circles()}<div class="discussion-layout">${community()}${sidebar()}</div>${discovery()}`;
}

export function VariantB() {
  return `<div class="workspace-title"><div><p class="eyebrow">Your community, beyond the event</p><h2>A place to keep<br>the ideas moving.</h2></div><span class="workspace-label">CIRCLE WORKSPACE / ${selectedEvent().title}</span></div>
    <div class="workspace-layout"><aside class="workspace-nav">${discovery(true)}${circles(true)}</aside>${community()}${sidebar()}</div>`;
}

export function VariantC() {
  return `${hero(true)}<div class="journal-layout">${discovery(true)}<section class="journal-feature"><p class="eyebrow">The circle spotlight / ${selectedEvent().product}</p>
      <h2>${selectedEvent().title}</h2><p>${selectedEvent().description}</p>${circles(true)}</section></div>
    <div class="journal-discussion"><div class="journal-heading"><p class="eyebrow">Don't let a good conversation end.</p><h2>From one shared moment<br>to your next big idea.</h2></div>${community()}</div>${sidebar()}`;
}

function notifyParent() {
  if (!embedded || window.parent === window) return;
  window.parent.postMessage({
    type: 'eventcircle:state', variant, height: Math.ceil(root.getBoundingClientRect().height),
  }, parentOrigin);
}

function render(focusSelector) {
  const stateOpen = document.querySelector('.state-panel')?.open;
  root.innerHTML = `<a class="skip-link" href="#main">Skip to community content</a>
    <div class="prototype-banner"><strong>EVENTCIRCLE / THROWAWAY PROTOTYPE</strong><span>Real event context. Simulated RSVP, people, roles, and conversations.</span></div>
    ${embedded ? '' : `<header class="site-header"><a class="brand" href="?variant=${variant}" aria-label="Test circle event preview"><span class="adobe-mark" aria-hidden="true">A</span><strong>Adobe</strong><span class="brand-divider"></span>Events<span class="beta">CONCEPT</span></a>
      <nav aria-label="Main"><a href="#event-overview">Event overview</a><a href="#venue">Venue</a><a href="#eventcircle">EventCircle</a></nav>
      <span class="profile-chip">${avatar(displayName(), true)}<span>${displayName()}<small>Simulated profile</small></span></span></header>`}
    <main id="main" class="variant-${variant.toLowerCase()}"><div class="page-content">${eventHost()}</div>
      <section id="eventcircle" class="eventcircle-boundary" aria-label="EventCircle prototype">
      <div class="eventcircle-intro"><div><p class="eyebrow">INTRODUCING EVENTCIRCLE / AN OPTIONAL COMMUNITY CONCEPT</p><h2>Make the connection.<br>Keep the conversation.</h2></div><p>Meet before Test circle. Share ideas while you're there.<br>Come back to your people when it's over.</p></div>
      ${controls()}
      <p id="notice" class="notice" role="status" aria-live="polite">Explore freely. Everything here stays in this browser tab's memory.</p>
      <div class="page-content">${{ A: VariantA, B: VariantB, C: VariantC }[variant]() }${moderation()}${statePanel()}</div></section>
      ${embedded ? '' : `<section class="host-social"><h2>Stay connected with Adobe Creative Cloud on social.</h2><p>EventCircle adds attendee-to-attendee conversation alongside the existing event experience.</p><a href="${hostEvent.source}" target="_blank" rel="noopener noreferrer">View the original event page &nearr;</a></section>`}
    </main>${embedded ? '' : '<footer class="site-footer"><strong>EventCircle</strong><span>Find your event. Meet your circle.</span><span>Adobe confidential concept &middot; Branch prototype only</span></footer>'}`;
  if (stateOpen) document.querySelector('.state-panel').open = true;
  // Only loopback and the named feature-preview host can render this study.
  if (enabled && !embedded) root.append(createSwitcher(variant, switchVariant));
  if (focusSelector) document.querySelector(focusSelector)?.focus();
  window.requestAnimationFrame(notifyParent);
}

function switchVariant(delta) {
  const keys = Object.keys(variants);
  variant = keys[(keys.indexOf(variant) + delta + keys.length) % keys.length];
  const url = new URL(window.location.href);
  url.searchParams.set('variant', variant);
  window.history.replaceState(null, '', url);
  render(`[data-direction="${delta > 0 ? '1' : '-1'}"]`);
  notice(`Layout ${variant}: ${variants[variant]}. Demo state is preserved; expand Under the hood to inspect it.`);
}

function reportDialog(postId) {
  const dialog = createTag('dialog', { class: 'report-dialog', 'aria-labelledby': 'report-title' });
  dialog.innerHTML = `<form method="dialog"><p class="eyebrow">Look out for your circle</p><h2 id="report-title">Report conversation</h2>
    <p>A simulated moderator will review this. The post stays visible until a decision is made.</p>
    <label>Why are you reporting this?<select name="reason"><option>Spam or promotion</option><option>Harassment or unkind behavior</option><option>Off-topic or misleading</option></select></label>
    <div class="form-footer"><button class="button secondary" value="cancel">Cancel</button><button class="button primary" value="report">Send demo report</button></div></form>`;
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'report') {
      state.reports.push({ postId, reason: dialog.querySelector('select').value, status: 'pending' });
      render(`[data-action="report"][data-id="${postId}"]`);
      notice('Report queued in memory. Select Moderator (simulated) to review it in Community care.');
    }
    dialog.remove();
  }, { once: true });
  root.append(dialog);
  dialog.showModal();
}

function rsvpDialog() {
  const attendee = state.role !== 'visitor';
  const dialog = createTag('dialog', { class: 'report-dialog', 'aria-labelledby': 'rsvp-title' });
  dialog.innerHTML = `<form method="dialog"><p class="eyebrow">TEST CIRCLE / DEMO RSVP</p><h2 id="rsvp-title">${attendee ? "You're on the demo list." : 'Make room for a new connection.'}</h2>
    <p>${attendee ? 'This simulated profile already has a Test circle registration.' : 'Try a simulated RSVP to unlock the option to join the Test circle community.'} No real registration or Adobe sign-in takes place.</p>
    <div class="rsvp-benefit"><strong>Your next great connection starts here.</strong><p>After registering, choose to join the attendee circle: introduce yourself, swap ideas, and keep learning together after December 10.</p></div>
    <p class="small-note">Joining the circle is a separate, optional action. Nothing is joined automatically.</p>
    <div class="form-footer"><button class="button secondary" value="cancel">Not now</button><button class="button primary" value="continue">${attendee ? 'Explore my circle' : 'Simulate RSVP'}</button></div></form>`;
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'continue') {
      if (!attendee) state.role = 'attendee';
      state.event = hostEvent.id;
      state.scope = 'event';
      render('[data-action="join"]');
      document.querySelector('#eventcircle').scrollIntoView({ block: 'start' });
      notice(attendee ? 'Your demo registration is ready. Joining the circle is your choice.' : 'Demo RSVP complete. No registration was sent. You can now choose to join this circle.');
    }
    dialog.remove();
  }, { once: true });
  root.append(dialog);
  dialog.showModal();
}

if (enabled) {
  if (embedded) document.documentElement.dataset.embedded = 'true';
  render();
  root.addEventListener('input', (event) => {
    if (event.target.closest('#compose')) state.composer[event.target.name] = event.target.value;
    const reply = event.target.closest('.reply-form');
    if (reply) state.replies[reply.dataset.post] = event.target.value;
  });
  root.addEventListener('change', (event) => {
    if (['role', 'identity', 'retention'].includes(event.target.id)) {
      state[event.target.id] = event.target.value;
      render(`#${event.target.id}`);
      notice('Demo settings changed. Registration and posting controls now reflect the simulated role.');
    }
  });
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || target.closest('.prototype-switcher')) return;
    const { action, id } = target.dataset;
    let message = '';
    if (action === 'rsvp') {
      rsvpDialog();
      return;
    }
    if (action === 'explore-circle') {
      state.event = hostEvent.id;
      state.scope = 'event';
      render('[data-action="join"]');
      document.querySelector('#eventcircle').scrollIntoView({ block: 'start' });
      notice('Welcome to the Test circle preview. Registered demo attendees can choose to join; visitors can read first.');
      return;
    }
    if (action === 'event' || action === 'scope') {
      state[action] = id;
      state.showComposer = false;
      message = `${action === 'event' ? selectedEvent().title : scopes.find((scope) => scope.id === id).name} selected.`;
    } else if (action === 'join') {
      if (!registered()) {
        notice('Join restricted: this demo profile has no registration for this event. Try Test circle with the attendee role, or use the simulated RSVP.');
        return;
      }
      if (member()) {
        state.joined.delete(circleKey());
        message = 'You left this demo circle. Your existing contributions remain in memory.';
      } else {
        state.joined.add(circleKey());
        message = 'Welcome to your circle. You can now start a conversation or reply.';
      }
    } else if (action === 'compose') state.showComposer = true;
    else if (action === 'cancel-compose') state.showComposer = false;
    else if (action === 'reset') {
      state = seed();
      message = 'Demo reset. All in-memory changes have been cleared.';
    } else if (action === 'report') {
      reportDialog(id);
      return;
    } else if (['remove', 'keep'].includes(action) && state.role === 'moderator') {
      const report = state.reports.find((item) => item.postId === id && item.status === 'pending');
      if (!report) return;
      report.status = action === 'remove' ? 'removed' : 'kept';
      state.posts.find((post) => post.id === id).hidden = action === 'remove';
      message = action === 'remove' ? 'Conversation removed from the demo feed. Decision recorded in live state.' : 'Report dismissed. Conversation remains visible.';
    } else return;
    render(action === 'compose' ? '#compose input' : `[data-action="${action}"]${id ? `[data-id="${id}"]` : ''}`);
    if (message) notice(message);
  });
  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.closest('dialog')) return;
    event.preventDefault();
    const data = new FormData(form);
    if (form.id === 'discovery') {
      state.query = data.get('query').trim();
      state.product = data.get('product');
      render('#discovery input');
      return;
    }
    if (!member()) {
      notice('Posting restricted. Join this circle with a registered demo attendee first.');
      return;
    }
    if (form.id === 'compose') {
      const title = data.get('title').trim();
      const body = data.get('body').trim();
      if (!title || !body) {
        notice('Add a title and message before posting.');
        return;
      }
      sequence += 1;
      state.posts.unshift({
        id: `demo-${sequence}`, event: state.event, scope: state.scope, author: '', own: true,
        title, body, replies: [], hidden: false,
      });
      state.composer = { title: '', body: '' };
      state.showComposer = false;
      render('[data-action="compose"]');
      notice('Your conversation is live in this demo circle.');
    } else if (form.matches('.reply-form')) {
      const body = data.get('reply').trim();
      if (!body) {
        notice('Add a message before replying.');
        return;
      }
      state.posts.find((post) => post.id === form.dataset.post).replies.push({ body, author: '', own: true });
      delete state.replies[form.dataset.post];
      render(`#reply-${form.dataset.post}`);
      notice('Reply added to this demo conversation.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      switchVariant(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  if (embedded) {
    new ResizeObserver(notifyParent).observe(root);
    window.addEventListener('message', (event) => {
      if (event.source !== window.parent || event.origin !== parentOrigin
        || event.data?.type !== 'eventcircle:variant' || !Object.hasOwn(variants, event.data.variant)) return;
      const keys = Object.keys(variants);
      if (event.data.variant !== variant) {
        switchVariant(keys.indexOf(event.data.variant) - keys.indexOf(variant));
      } else notifyParent();
    });
  }
}
