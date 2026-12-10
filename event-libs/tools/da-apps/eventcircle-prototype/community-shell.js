export default function createCommunityShell({
  dialog, invite, launcher, isJoined,
}) {
  const controller = new AbortController();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  let opener;
  let railMotion;
  let inviteMotion;
  let closing = false;
  let destroyed = false;

  function update() {
    if (!isJoined()) {
      inviteMotion?.cancel();
      inviteMotion = null;
      invite.classList.remove('eventcircle-invite-dismissing');
      invite.inert = false;
      invite.hidden = false;
    }
    launcher.hidden = !isJoined() || dialog.open;
  }

  function dismissInvitation() {
    if (invite.hidden || inviteMotion) return;
    invite.inert = true;
    if (reducedMotion.matches || !invite.isConnected) {
      invite.hidden = true;
      return;
    }
    invite.classList.add('eventcircle-invite-dismissing');
    const bounds = invite.getBoundingClientRect();
    const style = window.getComputedStyle(invite);
    const parentStyle = window.getComputedStyle(invite.parentElement);
    const horizontal = parentStyle.display.includes('flex') && parentStyle.flexDirection.startsWith('row');
    const expanded = {
      width: `${bounds.width}px`,
      height: `${bounds.height}px`,
      padding: style.padding,
      margin: style.margin,
      borderWidth: style.borderWidth,
      minWidth: '0px',
      minHeight: '0px',
      ...(horizontal ? {
        flexBasis: `${bounds.width}px`, flexGrow: '0', flexShrink: '0',
        marginInlineStart: style.marginInlineStart,
      } : {}),
    };
    const collapsed = {
      width: '0px', height: '0px', padding: '0px', margin: '0px', borderWidth: '0px',
      minWidth: '0px', minHeight: '0px',
      ...(horizontal ? {
        flexBasis: '0px', flexGrow: '0', flexShrink: '0',
        marginInlineStart: `${-(Number.parseFloat(parentStyle.columnGap) || 0)}px`,
      } : {}),
    };
    // Wipe six alternating bands first, then collapse the space the card occupied.
    const frames = Array.from({ length: 8 }, (_, step) => ({
      offset: step / 10,
      maskPosition: Array.from({ length: 6 }, (unused, band) => {
        const progress = Math.min(1, Math.max(0, (step - band) / 2));
        const direction = band % 2 ? -1 : 1;
        return `${direction * progress * (bounds.width + 2)}px ${band * 20}%`;
      }).join(', '),
      ...(step === 0 || step === 7 ? expanded : {}),
    }));
    frames.push({ ...frames[7], ...collapsed, offset: 1 });
    inviteMotion = invite.animate(frames, { duration: 1000, easing: 'ease-in-out', fill: 'both' });
    inviteMotion.onfinish = () => {
      invite.hidden = true;
      inviteMotion.cancel();
      inviteMotion = null;
      invite.classList.remove('eventcircle-invite-dismissing');
      invite.inert = false;
    };
  }

  function open(trigger) {
    if (destroyed || dialog.open) return false;
    opener = trigger;
    dialog.showModal();
    document.documentElement.classList.add('eventcircle-popup-open');
    update();
    window.getComputedStyle(dialog, '::backdrop').getPropertyValue('opacity');
    dialog.classList.add('eventcircle-rail-visible');
    if (!reducedMotion.matches) {
      railMotion = dialog.animate([
        { transform: 'translateX(100%)' }, { transform: 'translateX(0)' },
      ], { duration: 1000, easing });
    }
    return true;
  }

  function close() {
    if (destroyed || !dialog.open || closing) return;
    const transform = window.getComputedStyle(dialog).transform;
    railMotion?.cancel();
    closing = true;
    dialog.classList.remove('eventcircle-rail-visible');
    dialog.classList.add('eventcircle-rail-closing');
    if (reducedMotion.matches) {
      dialog.close();
      return;
    }
    railMotion = dialog.animate([
      { transform }, { transform: 'translateX(100%)' },
    ], { duration: 1000, easing, fill: 'forwards' });
    railMotion.onfinish = () => dialog.close();
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  }, { signal: controller.signal });
  dialog.addEventListener('close', () => {
    closing = false;
    railMotion?.cancel();
    railMotion = null;
    dialog.classList.remove('eventcircle-rail-visible', 'eventcircle-rail-closing');
    document.documentElement.classList.remove('eventcircle-popup-open');
    update();
    if (isJoined()) {
      // launcher.focus();
      dismissInvitation();
    } else {
      const target = opener?.isConnected && !opener.closest('[hidden], [inert]')
        ? opener : invite.querySelector('.eventcircle-explore');
      target?.focus();
    }
  }, { signal: controller.signal });

  function destroy() {
    destroyed = true;
    controller.abort();
    railMotion?.cancel();
    inviteMotion?.cancel();
    if (dialog.open) dialog.close();
    dialog.classList.remove('eventcircle-rail-visible', 'eventcircle-rail-closing');
    invite.classList.remove('eventcircle-invite-dismissing');
    invite.inert = false;
    document.documentElement.classList.remove('eventcircle-popup-open');
  }

  return { open, close, update, destroy };
}
