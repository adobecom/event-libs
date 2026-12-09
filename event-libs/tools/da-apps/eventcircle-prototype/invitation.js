import { createTag } from '../../../v1/utils/utils.js';

export default function invitation() {
  return `<aside class="rsvp-circle-teaser" aria-label="Your RSVP comes with a circle">
    <span class="teaser-icon" aria-hidden="true">&#9678;</span>
    <p class="eyebrow">ONE EVENT. CONNECTIONS THAT CONTINUE.</p>
    <h2>Your ticket is just<br>the beginning.</h2>
    <p>Don't just attend Test circle. Find your people.</p>
    <ul><li>Meet creatives who share your interests.</li><li>Swap ideas, ask questions, and get peer help.</li><li>Keep learning together after the event.</li></ul>
    <div class="teaser-people"><span class="teaser-avatars" aria-hidden="true"><span>JC</span><span>SR</span><span>AP</span></span><span>A preview of your future circle<br><small>Illustrative profiles, not real attendees</small></span></div>
    <button class="eventcircle-explore" data-action="explore-circle" aria-haspopup="dialog" aria-controls="eventcircle-community-popup">Explore the event circle &rarr;</button>
    <span class="small-note">For registered attendees &middot; joining is optional</span>
  </aside>`;
}

export function createLauncher() {
  const launcher = createTag('button', {
    class: 'eventcircle-launcher', type: 'button', hidden: '',
    'data-action': 'open-circle-rail', 'aria-haspopup': 'dialog',
    'aria-controls': 'eventcircle-community-popup',
    'aria-label': 'Open Event Circle in the side rail',
    title: 'Open Event Circle',
  });
  launcher.innerHTML = '<span aria-hidden="true">&#9678;</span><span>Event Circle</span>';
  return launcher;
}
