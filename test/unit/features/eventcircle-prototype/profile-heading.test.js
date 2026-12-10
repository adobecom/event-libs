import { expect } from '@esm-bundle/chai';

describe('EventCircle profile-driven heading', () => {
  let frame;

  beforeEach(async () => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<iframe title="EventCircle test"></iframe>';
    frame = document.querySelector('iframe');
    const ready = new Promise((resolve) => {
      const onMessage = (event) => {
        if (event.source !== frame.contentWindow || event.data?.type !== 'eventcircle:state') return;
        window.removeEventListener('message', onMessage);
        resolve();
      };
      window.addEventListener('message', onMessage);
    });
    frame.src = '/event-libs/tools/da-apps/eventcircle-prototype.html?embedded=1';
    await ready;
  });

  afterEach(() => {
    frame.remove();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
  });

  async function sendProfile(profile) {
    const expected = `${profile.username && profile.profession ? profile.profession : 'People'} You May Like to Follow`;
    const rendered = new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (heading() !== expected) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(frame.contentDocument.body, { childList: true, subtree: true });
    });
    frame.contentWindow.postMessage({ type: 'eventcircle:profile', ...profile }, window.location.origin);
    await rendered;
  }

  function heading() {
    return frame.contentDocument.querySelector('#peer-recommendations-title').textContent;
  }

  it('updates roles without clearing membership and returns to a neutral heading on sign-out', async () => {
    expect(heading()).to.equal('People You May Like to Follow');
    await sendProfile({ username: 'Test Attendee', profession: 'Animators' });
    expect(heading()).to.equal('Animators You May Like to Follow');
    frame.contentDocument.querySelector('[data-action="join"]').click();
    expect(frame.contentDocument.querySelector('[data-action="join"]').textContent).to.equal('Leave circle');

    await sendProfile({ username: 'Test Attendee', profession: 'Graphic Designers' });
    expect(heading()).to.equal('Graphic Designers You May Like to Follow');
    expect(frame.contentDocument.querySelector('[data-action="join"]').textContent).to.equal('Leave circle');

    await sendProfile({ username: null, profession: 'Animators' });
    expect(heading()).to.equal('People You May Like to Follow');
    expect(frame.contentDocument.querySelector('[data-action="join"]').disabled).to.be.true;
  });

  it('renders profile headings as text rather than HTML and clears a missing role', async () => {
    await sendProfile({ username: 'Test Attendee', profession: '<img src=x onerror=alert(1)>' });
    expect(heading()).to.equal('<img src=x onerror=alert(1)> You May Like to Follow');
    expect(frame.contentDocument.querySelector('#peer-recommendations-title img')).to.equal(null);
    await sendProfile({ username: 'Test Attendee' });
    expect(heading()).to.equal('People You May Like to Follow');
  });

  it('seeds the San Jose discovery, experienced designer, follow, and thread flow', async () => {
    const ready = new Promise((resolve) => {
      const onMessage = (event) => {
        if (event.source !== frame.contentWindow || event.data?.type !== 'eventcircle:state') return;
        if (!frame.contentDocument.querySelector('.peer-attendance')) return;
        window.removeEventListener('message', onMessage);
        resolve();
      };
      window.addEventListener('message', onMessage);
    });
    frame.src = '/event-libs/tools/da-apps/eventcircle-prototype.html?embedded=1&demo=san-jose';
    await ready;
    const doc = frame.contentDocument;
    expect(doc.body.textContent).to.include('Create Now: Portland Design Month');
    expect(doc.body.textContent).to.not.include('Bucharest');
    expect(doc.querySelector('.peer-attendance').textContent).to.include('Jamie Chen is going.');
    expect(doc.querySelectorAll('.post')).to.have.length(3);
    expect(doc.querySelectorAll('.reply')).to.have.length(5);
    expect(doc.body.textContent).to.include('What should a beginner include in a first design portfolio?');
    expect(doc.querySelector('[data-action="peer-profile"]')).to.equal(null);
    await sendProfile({ username: 'Alex Morgan', profession: 'Graphic Designers' });
    doc.querySelector('[data-action="join"]').click();
    doc.querySelector('[data-action="peer-profile"][data-id="jamie"]').click();
    const dialog = doc.querySelector('.peer-profile[open]');
    expect(dialog.textContent).to.include('Senior graphic designer');
    expect(dialog.textContent).to.include('8 years in graphic design');
    const follow = dialog.querySelector('[data-action="follow-peer"]');
    expect(follow.textContent).to.equal('Follow');
    follow.click();
    expect(follow.textContent).to.equal('Following');
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
    dialog.close();
    await closed;
    const form = doc.querySelector('#post-san-jose-first-event .reply-form');
    const input = form.querySelector('input');
    input.value = 'I started graphic design six months ago. Looking forward to meeting everyone!';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(doc.querySelector('#post-san-jose-first-event').textContent).to.include(input.value);
    expect(doc.querySelector('#post-san-jose-first-event').textContent).to.include('Alex Morgan');
  });

  it('matches every peer profile and follow toggle to a graphic designer', async () => {
    await sendProfile({ username: 'Test Attendee', profession: 'Graphic Designers' });
    const doc = frame.contentDocument;
    doc.querySelector('[data-action="join"]').click();
    const peers = [...doc.querySelectorAll('[data-action="peer-profile"]')];
    for (const peer of peers) {
      peer.click();
      const dialog = doc.querySelector('.peer-profile[open]');
      expect(dialog.querySelector('.peer-specialty').textContent.toLowerCase()).to.include('designer');
      expect(dialog.querySelector('.peer-bio').textContent.toLowerCase()).to.not.include('photo');
      expect(dialog.querySelector('.peer-interests').textContent).to.not.include('Lightroom');
      expect(dialog.querySelector('.peer-interests').getAttribute('aria-label')).to.equal('Interests');
      const follow = dialog.querySelector('[data-action="follow-peer"]');
      expect(follow.textContent).to.equal('Follow');
      follow.click();
      expect(follow.textContent).to.equal('Following');
      follow.click();
      expect(follow.textContent).to.equal('Follow');
      const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
      dialog.close();
      await closed;
    }
  });

  it('closes stale peer details on a role change and uses neutral details for unknown roles', async () => {
    await sendProfile({ username: 'Test Attendee', profession: 'Graphic Designers' });
    const doc = frame.contentDocument;
    doc.querySelector('[data-action="join"]').click();
    doc.querySelector('[data-action="peer-profile"]').click();
    await sendProfile({ username: 'Test Attendee', profession: 'Animators' });
    expect(Boolean(doc.querySelector('.peer-profile[open]'))).to.be.false;
    doc.querySelector('[data-action="peer-profile"]').click();
    expect(doc.querySelector('.peer-profile[open] .peer-specialty').textContent.toLowerCase()).to.include('animator');
    expect(doc.querySelector('.peer-profile[open] [data-action="follow-peer"]').textContent).to.equal('Follow');

    await sendProfile({ username: 'Test Attendee', profession: null });
    expect(Boolean(doc.querySelector('.peer-profile[open]'))).to.be.false;
    doc.querySelector('[data-action="peer-profile"]').click();
    expect(doc.querySelector('.peer-profile[open] .peer-specialty').textContent).to.equal('Event attendee');
    expect(doc.querySelector('.peer-profile[open] [data-action="follow-peer"]').textContent).to.equal('Follow');
  });
});
