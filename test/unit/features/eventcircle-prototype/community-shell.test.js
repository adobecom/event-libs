import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import createCommunityShell from '../../../../event-libs/tools/da-apps/eventcircle-prototype/community-shell.js';

describe('EventCircle community shell', () => {
  let shell;
  let dialog;
  let invite;
  let launcher;
  let joined;
  let reducedMotion;
  let inviteAnimations;

  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<section><aside><button class="eventcircle-explore">Explore</button></aside></section><dialog><button>Close</button></dialog><button hidden>Event Circle</button>';
    dialog = document.querySelector('dialog');
    invite = document.querySelector('aside');
    launcher = document.body.lastElementChild;
    joined = false;
    reducedMotion = { matches: false };
    sinon.stub(window, 'matchMedia').returns(reducedMotion);
    inviteAnimations = sinon.spy(invite, 'animate');
    shell = createCommunityShell({
      dialog, invite, launcher, isJoined: () => joined,
    });
  });

  afterEach(() => {
    shell.destroy();
    sinon.restore();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
  });

  async function closeRail() {
    const closed = new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
    shell.close();
    dialog.getAnimations().forEach((animation) => animation.finish());
    await closed;
  }

  it('starts the strip dismissal on joining while the rail remains open', async () => {
    shell.open(invite.querySelector('button'));
    joined = true;
    shell.update();

    expect(dialog.open).to.be.true;
    expect(invite.classList.contains('eventcircle-invite-dismissing')).to.be.true;
    expect(invite.inert).to.be.true;
    expect(inviteAnimations.callCount).to.equal(1);
    expect(launcher.hidden).to.be.true;

    const dismissal = inviteAnimations.firstCall.returnValue;
    expect(dismissal.effect.getTiming().duration).to.equal(1000);
    expect(dismissal.effect.getKeyframes()[0].maskPosition.split(',')).to.have.length(6);
    shell.update();
    await closeRail();
    expect(inviteAnimations.callCount).to.equal(1);
    expect(launcher.hidden).to.be.false;

    dismissal.finish();
    await new Promise((resolve) => dismissal.addEventListener('finish', resolve, { once: true }));
    expect(invite.hidden).to.be.true;
    shell.open(launcher);
    await closeRail();
    expect(inviteAnimations.callCount).to.equal(1);
    expect(invite.hidden).to.be.true;
  });

  it('restores the invitation when leaving during dismissal and allows joining again', () => {
    shell.open(invite.querySelector('button'));
    joined = true;
    shell.update();
    expect(inviteAnimations.callCount).to.equal(1);
    const dismissal = inviteAnimations.firstCall.returnValue;

    joined = false;
    shell.update();
    expect(dismissal.playState).to.equal('idle');
    expect(invite.hidden).to.be.false;
    expect(invite.inert).to.be.false;
    expect(invite.classList.contains('eventcircle-invite-dismissing')).to.be.false;
    expect(launcher.hidden).to.be.true;
    expect(dialog.open).to.be.true;

    joined = true;
    shell.update();
    expect(inviteAnimations.callCount).to.equal(2);
  });

  it('restores the invitation when sign-out clears membership after dismissal', async () => {
    shell.open(invite.querySelector('button'));
    joined = true;
    shell.update();
    expect(inviteAnimations.callCount).to.equal(1);
    const dismissal = inviteAnimations.firstCall.returnValue;
    dismissal.finish();
    await new Promise((resolve) => dismissal.addEventListener('finish', resolve, { once: true }));
    expect(invite.hidden).to.be.true;

    joined = false;
    shell.update();
    expect(invite.hidden).to.be.false;
    expect(invite.inert).to.be.false;
    expect(launcher.hidden).to.be.true;
  });

  it('dismisses immediately on joining with reduced motion and restores on leaving', () => {
    reducedMotion.matches = true;
    shell.open(invite.querySelector('button'));
    joined = true;
    shell.update();
    expect(dialog.open).to.be.true;
    expect(invite.hidden).to.be.true;
    expect(inviteAnimations.called).to.be.false;

    joined = false;
    shell.update();
    expect(invite.hidden).to.be.false;
    expect(invite.inert).to.be.false;
  });
});
