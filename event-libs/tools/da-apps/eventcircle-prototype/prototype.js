// Three event-page UI studies on one route (?variant=A/B/C). Throwaway, in-memory only.
import { createTag } from '../../../v1/utils/utils.js';
import createSwitcher, { variants } from './switcher.js';
import invitation, { createLauncher } from './invitation.js';
import createCommunityShell from './community-shell.js';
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
];
const scopes = [
  { id: 'event', name: 'The main circle', type: 'Event' },
];
const peers = [
  {
    id: 'jamie', name: 'Jamie Chen', specialty: 'Portrait photographer', location: 'Bucharest, Romania',
    bio: 'Chasing natural light and honest expressions. Always happy to swap portrait lighting ideas.',
    interests: ['Portraits', 'Lightroom', 'Natural light'],
  },
  {
    id: 'sam', name: 'Sam Rivera', specialty: 'Street photographer', location: 'Madrid, Spain',
    bio: 'Finding everyday stories in city streets. Looking to meet other creatives for a photo walk.',
    interests: ['Street photography', 'Composition', 'Photo walks'],
  },
  {
    id: 'alex', name: 'Alex Park', specialty: 'Landscape photographer', location: 'Berlin, Germany',
    bio: 'Early mornings, wide horizons, and a thoughtful edit. Let us compare our favorite workflows.',
    interests: ['Landscapes', 'Photoshop', 'Color grading'],
  },
  {
    id: 'riley', name: 'Riley Kim', specialty: 'Event photographer', location: 'Paris, France',
    bio: 'Documenting the energy between the big moments. Here to exchange tips and meet collaborators.',
    interests: ['Events', 'Storytelling', 'Lightroom'],
  },
];

function seed() {
  return {
    event: hostEvent.id, scope: 'event', role: 'attendee', username: embedded ? null : 'Morgan Lee',
    joined: new Set(), following: new Set(), reports: [],
    composer: { title: '', body: '' }, replies: {}, showComposer: false,
    posts: events.flatMap((event) => scopes.map((scope) => ({
      id: `${event.id}-${scope.id}-seed`, event: event.id, scope: scope.id,
      author: 'Jamie Chen', own: false,
      title: event.topic,
      body: 'What would you love to learn or share at this event? Introduce yourself, find someone with a shared interest, and keep the conversation going afterward.',
      replies: [{ author: 'Riley Kim', body: 'I am exploring this too! Happy to compare approaches.', own: false }],
      hidden: false,
    }))),
  };
}

const state = seed();
let variant = Object.hasOwn(variants, new URLSearchParams(window.location.search).get('variant'))
  ? new URLSearchParams(window.location.search).get('variant') : 'A';
let sequence = 0;
let shell;
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const selectedEvent = () => events.find((event) => event.id === state.event);
const circleKey = () => `${state.event}-${state.scope}`;
const registered = () => state.role !== 'visitor' && state.event === hostEvent.id
  && Boolean(state.username);
const member = () => registered() && state.joined.has(circleKey());
const displayName = () => state.username || 'Guest';
const visiblePosts = () => state.posts.filter((post) => post.event === state.event
  && post.scope === state.scope && !post.hidden);
const button = (label, action, attrs = '', style = 'secondary') => `<button class="button ${style}" data-action="${action}" ${attrs}>${label}</button>`;
const avatar = (name, small = false) => `<span class="avatar ${small ? 'small' : ''}" aria-hidden="true">${escape(name.split(' ').map((word) => word[0]).slice(0, 2).join(''))}</span>`;

function notice(message) {
  document.querySelector('#notice').textContent = message;
}

function eventHost() {
  return `<section class="event-host" aria-label="Test circle event page preview">
    <div class="host-source"><span>LOCAL PREVIEW OF YOUR TEST EVENT</span><a href="${hostEvent.source}" target="_blank" rel="noopener noreferrer">Open original event page &nearr;</a></div>
    <nav class="host-breadcrumbs" aria-label="Breadcrumb"><a href="${hostEvent.source}" target="_blank" rel="noopener noreferrer">Adobe Events</a><span aria-hidden="true">/</span><span>${hostEvent.title}</span></nav>
    <div class="host-overview" id="event-overview">${invitation()}</div>
    <section class="host-venue" id="venue" aria-label="Event venue"><div><p class="eyebrow">VENUE</p><h2>${hostEvent.venue}</h2><p>${hostEvent.address}</p><span>Venue content from your supplied event page</span></div>
      <img src="eventcircle-prototype/venue-map.png" alt="Street map showing ParkLake Shopping Center in Bucharest" width="600" height="400"></section>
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

function peerRecommendations() {
  const joined = member();
  return `<section class="peer-recommendations" aria-labelledby="peer-recommendations-title">
    <p class="eyebrow">A preview of your future circle</p>
    <h3 id="peer-recommendations-title">Photographers You May Like to Follow</h3>
    <p class="muted">${joined ? 'Find a familiar interest. Select a photographer to meet them.' : 'Meet creatives who see the world like you. Join the circle to view their profiles.'}</p>
    <ul class="peer-list">${peers.map((peer) => `<li>${joined
    ? `<button type="button" class="peer-person" data-action="peer-profile" data-id="${peer.id}" aria-haspopup="dialog" aria-label="View ${peer.name}'s profile">${avatar(peer.name)}<span>${peer.name.split(' ')[0]}</span></button>`
    : `<div class="peer-person">${avatar(peer.name)}<span>${peer.name.split(' ')[0]}</span></div>`}</li>`).join('')}</ul>
    <p class="small-note">Photography example &middot; Illustrative profiles, not real attendee recommendations.</p>
  </section>`;
}

function community() {
  const event = selectedEvent();
  const scope = scopes.find((item) => item.id === state.scope);
  const canPost = member();
  return `<section class="community" id="community" aria-label="Circle discussion">
    <div class="community-heading"><div><p class="eyebrow">${event.title} / ${scope.type} circle</p>
      <h2>${scope.name}</h2><p class="muted">A little curiosity goes a long way.</p></div>
      ${button(canPost ? 'Leave circle' : 'Join circle', 'join', state.username ? '' : 'disabled', canPost ? 'secondary' : 'primary')}</div>
    <div class="membership ${canPost ? 'is-member' : ''}"><span class="live-dot"></span>
      ${canPost ? `You're in. Posting as <strong>${escape(displayName())}</strong>.` : !state.username
    ? 'Sign in on the event page to join and post with your profile name.'
    : registered()
    ? 'Demo registration found for Test circle. Join to post and reply.'
    : 'Read-only preview. This simulated profile is not registered for this event; joining and posting are restricted.'}
    </div>
    ${peerRecommendations()}
    <div class="feed-toolbar"><strong>${visiblePosts().length} conversations</strong>
      ${button('Start a conversation', 'compose', canPost ? '' : 'disabled', 'primary')}</div>
    ${state.showComposer && canPost ? `<form class="composer" id="compose">
      <h3>Something on your mind?</h3><p class="muted">Be curious, kind, and generous with what you know.</p>
      <label>Conversation title<input name="title" maxlength="120" required value="${escape(state.composer.title)}" placeholder="Ask a question or share an idea"></label>
      <label>Your message<textarea name="body" maxlength="2000" rows="3" required placeholder="Give your circle a little context...">${escape(state.composer.body)}</textarea></label>
      <div class="form-footer"><span class="muted">Posting as ${escape(displayName())}</span>${button('Cancel', 'cancel-compose')}<button class="button primary">Post conversation</button></div>
    </form>` : ''}
    <div class="posts">${visiblePosts().map((post) => {
    const author = post.author;
    const report = state.reports.find((item) => item.postId === post.id && item.status === 'pending');
    return `<article class="post" id="post-${post.id}">
      <div class="post-author">${avatar(author)}<div><strong>${escape(author)}</strong><span class="muted">${post.own ? 'You &middot; Just now' : 'Demo attendee &middot; 2 days ago'}</span></div><span class="post-category">Shared learning</span></div>
      <h3>${escape(post.title)}</h3><p class="post-body">${escape(post.body)}</p>
      <div class="post-actions"><span>${post.replies.length} ${post.replies.length === 1 ? 'reply' : 'replies'}</span>
        ${button(report ? 'Reported - awaiting review' : 'Report to moderator', 'report', `data-id="${post.id}" ${report ? 'disabled' : ''}`, 'text-button')}</div>
      <div class="replies">${post.replies.map((reply) => `<div class="reply">${avatar(reply.author, true)}<div><strong>${escape(reply.author)}</strong><p>${escape(reply.body)}</p></div></div>`).join('')}</div>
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
      <p>See something off? Report a conversation for simulated review.</p></section></aside>`;
}

export function VariantA() {
  return `${hero()}<div class="discussion-layout">${community()}${sidebar()}</div>`;
}

export function VariantB() {
  return `<div class="workspace-title"><div><p class="eyebrow">Your community, beyond the event</p><h2>A place to keep<br>the ideas moving.</h2></div><span class="workspace-label">CIRCLE WORKSPACE / ${selectedEvent().title}</span></div>
    <div class="workspace-layout">${community()}${sidebar()}</div>`;
}

export function VariantC() {
  return `${hero(true)}<div class="journal-layout">${sidebar()}<section class="journal-feature"><p class="eyebrow">The circle spotlight / ${selectedEvent().product}</p>
      <h2>${selectedEvent().title}</h2><p>${selectedEvent().description}</p></section></div>
    <div class="journal-discussion"><div class="journal-heading"><p class="eyebrow">Don't let a good conversation end.</p><h2>From one shared moment<br>to your next big idea.</h2></div>${community()}</div>`;
}

function notifyParent() {
  if (!embedded || window.parent === window) return;
  window.parent.postMessage({
    type: 'eventcircle:state', variant, joined: member(),
    height: Math.ceil(root.getBoundingClientRect().height),
  }, parentOrigin);
}

function setSurface() {
  document.documentElement.dataset.circleSurface = 'rail';
  if (embedded) window.scrollTo(0, 0);
  else {
    root.querySelector('.eventcircle-popup').classList.add('eventcircle-side-rail');
  }
}

function render(focusSelector) {
  if (!member()) root.querySelector('.peer-profile[open]')?.close();
  if (!root.querySelector('#eventcircle')) {
    const content = `<section id="eventcircle" class="eventcircle-boundary" aria-label="EventCircle prototype">
      <div class="eventcircle-intro"><div><p class="eyebrow">INTRODUCING EVENTCIRCLE / AN OPTIONAL COMMUNITY CONCEPT</p><h2>Make the connection.<br>Keep the conversation.</h2></div><p>Meet before Test circle. Share ideas while you're there.<br>Come back to your people when it's over.</p></div>
      <p id="notice" class="notice" role="status" aria-live="polite"></p>
      <div class="page-content" id="community-content"></div></section>`;
    root.innerHTML = `<a class="skip-link" href="#main">Skip to main content</a>
      ${embedded ? '' : `<header class="site-header"><a class="brand" href="?variant=${variant}" aria-label="Test circle event preview"><span class="adobe-mark" aria-hidden="true">A</span><strong>Adobe</strong><span class="brand-divider"></span>Events<span class="beta">CONCEPT</span></a>
        <nav aria-label="Main"><a href="#event-overview">Event overview</a><a href="#venue">Venue</a><a href="#eventcircle" data-action="explore-circle" aria-haspopup="dialog">EventCircle</a></nav>
        <span class="profile-chip">${avatar(displayName(), true)}<span>${escape(displayName())}<small>Simulated profile</small></span></span></header>`}
      <main id="main"><h1 class="sr-only">Test circle community</h1>
      ${embedded ? content : `<div class="page-content">${eventHost()}</div>
        <dialog id="eventcircle-community-popup" class="eventcircle-popup" aria-labelledby="eventcircle-popup-title"><header class="eventcircle-popup-header"><div><h2 id="eventcircle-popup-title">EventCircle</h2><p>Simulated attendee community. Changes reset on reload.</p></div><button class="eventcircle-popup-close" data-action="close-circle" aria-label="Close event circle" autofocus>&times;</button></header><div class="eventcircle-popup-content">${content}</div></dialog>`}
      ${embedded ? '' : `<section class="host-social"><h2>Stay connected with Adobe Creative Cloud on social.</h2><p>EventCircle adds attendee-to-attendee conversation alongside the existing event experience.</p><a href="${hostEvent.source}" target="_blank" rel="noopener noreferrer">View the original event page &nearr;</a></section>`}
      </main>${embedded ? '' : '<footer class="site-footer"><strong>EventCircle</strong><span>Find your event. Meet your circle.</span><span>Adobe confidential concept &middot; Branch prototype only</span></footer>'}`;
    if (!embedded) {
      root.append(createLauncher());
      shell = createCommunityShell({
        dialog: root.querySelector('.eventcircle-popup'),
        invite: root.querySelector('.rsvp-circle-teaser'),
        launcher: root.querySelector('.eventcircle-launcher'),
        isJoined: member,
      });
    }
  }
  root.querySelector('main').className = `variant-${variant.toLowerCase()}`;
  const profile = root.querySelector('.profile-chip');
  if (profile) profile.innerHTML = `${avatar(displayName(), true)}<span>${escape(displayName())}<small>Simulated profile</small></span>`;
  root.querySelector('#community-content').innerHTML = { A: VariantA, B: VariantB, C: VariantC }[variant]();
  root.querySelector('#notice').textContent = '';
  // Only loopback and the named feature-preview host can render this study.
  if (enabled && !embedded) {
    root.querySelector('.prototype-switcher')?.remove();
    root.querySelector('.eventcircle-popup').append(createSwitcher(variant, switchVariant));
  }
  if (focusSelector) document.querySelector(focusSelector)?.focus();
  shell?.update();
  // Hidden dialog iframes can suspend animation frames, but profile changes must reach the host.
  notifyParent();
}

function switchVariant(delta) {
  const keys = Object.keys(variants);
  variant = keys[(keys.indexOf(variant) + delta + keys.length) % keys.length];
  const url = new URL(window.location.href);
  url.searchParams.set('variant', variant);
  window.history.replaceState(null, '', url);
  render(`[data-direction="${delta > 0 ? '1' : '-1'}"]`);
}

function reportDialog(postId) {
  const dialog = createTag('dialog', { class: 'report-dialog', 'aria-labelledby': 'report-title' });
  dialog.innerHTML = `<form method="dialog"><p class="eyebrow">Look out for your circle</p><h2 id="report-title">Report conversation</h2>
    <p>This prototype records your report in memory only. It is not sent to a real moderation service.</p>
    <label>Why are you reporting this?<select name="reason"><option>Spam or promotion</option><option>Harassment or unkind behavior</option><option>Off-topic or misleading</option></select></label>
    <div class="form-footer"><button class="button secondary" value="cancel">Cancel</button><button class="button primary" value="report">Send demo report</button></div></form>`;
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'report') {
      state.reports.push({ postId, reason: dialog.querySelector('select').value, status: 'pending' });
      render(`[data-action="report"][data-id="${postId}"]`);
      notice('Your demo report has been recorded. No report was sent to a real service.');
    }
    dialog.remove();
  }, { once: true });
  root.append(dialog);
  dialog.showModal();
}

function peerProfile(peerId) {
  if (!member()) {
    notice('Join this circle to view peer profiles.');
    return;
  }
  const peer = peers.find((item) => item.id === peerId);
  if (!peer || root.querySelector('.peer-profile[open]')) return;
  const dialog = createTag('dialog', { class: 'peer-profile', 'aria-labelledby': 'peer-profile-title' });
  dialog.innerHTML = `<form method="dialog" class="peer-profile-header"><span class="eyebrow">Meet your circle / Demo profile</span><button class="peer-profile-close" aria-label="Close peer profile" autofocus>&times;</button></form>
    ${avatar(peer.name)}<h2 id="peer-profile-title">${peer.name}</h2>
    <p class="peer-specialty">${peer.specialty}</p><p class="muted">${peer.location}</p>
    <p class="peer-bio">${peer.bio}</p>
    <ul class="peer-interests" aria-label="Photography interests">${peer.interests.map((interest) => `<li>${interest}</li>`).join('')}</ul>
    <button type="button" class="button primary" data-action="follow-peer" data-id="${peer.id}" aria-pressed="${state.following.has(peer.id)}">${state.following.has(peer.id) ? 'Following (demo)' : 'Follow photographer (demo)'}</button>
    <p class="small-note">Illustrative profile. Following is simulated in this tab only; no notification is sent.</p>
    <p class="peer-follow-status" role="status"></p>`;
  dialog.addEventListener('close', () => {
    dialog.remove();
    const target = member() ? root.querySelector(`[data-action="peer-profile"][data-id="${peer.id}"]`)
      : root.querySelector('[data-action="join"]');
    target?.focus();
  }, { once: true });
  root.append(dialog);
  dialog.showModal();
}

if (enabled) {
  if (embedded) document.documentElement.dataset.embedded = 'true';
  render();
  setSurface();
  root.addEventListener('input', (event) => {
    if (event.target.closest('#compose') && ['title', 'body'].includes(event.target.name)) {
      state.composer[event.target.name] = event.target.value;
    }
    const reply = event.target.closest('.reply-form');
    if (reply) state.replies[reply.dataset.post] = event.target.value;
  });
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || target.closest('.prototype-switcher')) return;
    const { action, id } = target.dataset;
    let message = '';
    if (action === 'explore-circle' || action === 'open-circle-rail') {
      if (action === 'open-circle-rail' && !member()) return;
      event.preventDefault();
      setSurface();
      if (!shell.open(target)) return;
      root.querySelector('.eventcircle-popup-content').scrollTop = 0;
      return;
    }
    if (action === 'close-circle') {
      shell.close();
      return;
    }
    if (action === 'peer-profile') {
      peerProfile(id);
      return;
    }
    if (action === 'follow-peer') {
      if (!member() || !peers.some((peer) => peer.id === id)) return;
      if (state.following.has(id)) state.following.delete(id);
      else state.following.add(id);
      const following = state.following.has(id);
      target.setAttribute('aria-pressed', String(following));
      target.textContent = following ? 'Following (demo)' : 'Follow photographer (demo)';
      root.querySelector('.peer-follow-status').textContent = following
        ? 'Added to your demo follows. No notification was sent.' : 'Removed from your demo follows.';
      return;
    }
    if (action === 'join') {
      if (!registered()) {
        notice('Joining this circle requires a registered attendee profile.');
        return;
      }
      if (member()) {
        state.joined.delete(circleKey());
        state.following.clear();
        message = 'You left this demo circle. Your existing contributions remain in memory.';
      } else {
        state.joined.add(circleKey());
        message = 'Welcome to your circle. You can now start a conversation or reply.';
      }
    } else if (action === 'compose') state.showComposer = true;
    else if (action === 'cancel-compose') state.showComposer = false;
    else if (action === 'report') {
      reportDialog(id);
      return;
    } else return;
    render(action === 'compose' ? '#compose input' : `[data-action="${action}"]${id ? `[data-id="${id}"]` : ''}`);
    if (message) notice(message);
  });
  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.closest('.report-dialog, .peer-profile')) return;
    event.preventDefault();
    const data = new FormData(form);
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
        id: `demo-${sequence}`, event: state.event, scope: state.scope, author: displayName(), own: true,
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
      state.posts.find((post) => post.id === form.dataset.post).replies.push({ body, author: displayName(), own: true });
      delete state.replies[form.dataset.post];
      render(`#reply-${form.dataset.post}`);
      notice('Reply added to this demo conversation.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (embedded && event.key === 'Escape' && !document.querySelector('.report-dialog[open], .peer-profile[open]')) {
      event.preventDefault();
      window.parent.postMessage({ type: 'eventcircle:close' }, parentOrigin);
      return;
    }
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || (!embedded && !root.querySelector('.eventcircle-popup').open)
      || event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .report-dialog, .peer-profile')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      switchVariant(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  if (embedded) {
    new ResizeObserver(notifyParent).observe(root);
    window.addEventListener('message', (event) => {
      if (event.source !== window.parent || event.origin !== parentOrigin) return;
      if (event.data?.type === 'eventcircle:profile') {
        const { username } = event.data;
        if (username !== null && (typeof username !== 'string' || !username.trim())) return;
        const nextUsername = username?.trim() || null;
        if (nextUsername === state.username) return;
        state.username = nextUsername;
        state.joined.clear();
        state.following.clear();
        state.showComposer = false;
        state.composer = { title: '', body: '' };
        state.replies = {};
        render();
        return;
      }
      if (event.data?.type === 'eventcircle:surface' && event.data.surface === 'rail') {
        setSurface();
        return;
      }
      if (event.data?.type !== 'eventcircle:variant' || !Object.hasOwn(variants, event.data.variant)) return;
      const keys = Object.keys(variants);
      if (event.data.variant !== variant) {
        switchVariant(keys.indexOf(event.data.variant) - keys.indexOf(variant));
      } else notifyParent();
    });
  }
}
