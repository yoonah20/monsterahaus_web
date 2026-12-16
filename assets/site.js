// Without native dialogs the links still lead to the in-page sections.
if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
  for (const panel of document.querySelectorAll('.panel')) {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', panel.getAttribute('aria-labelledby'));
    panel.before(dialog);
    dialog.append(panel);

    const profiles = panel.querySelectorAll('.person');
    const caption = panel.querySelector('.caption');
    function revealCredits() {
      const profile = panel.querySelector('.person[open]');
      if (!dialog.open || !profile) return;

      const row = profile.getBoundingClientRect();
      const top = caption.getBoundingClientRect().bottom;
      const bottom = dialog.getBoundingClientRect().bottom;
      // Keep the name visible if the full profile is taller than the available space.
      if (row.top < top || row.height > bottom - top) {
        dialog.scrollTop += row.top - top;
      } else if (row.bottom > bottom) {
        dialog.scrollTop += row.bottom - bottom;
      }
    }

    if (profiles.length) {
      // A collapsing row above the selection also changes its position.
      const observer = new ResizeObserver(revealCredits);
      for (const profile of profiles) {
        observer.observe(profile);
        profile.addEventListener('toggle', revealCredits);
      }
    }

    const hash = '#' + panel.id;
    const links = document.querySelectorAll('a[href="' + hash + '"]');
    for (const link of links) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        link.focus({preventScroll: true});
        dialog.classList.toggle('pointer-open', event.detail > 0);
        dialog.showModal();
        dialog.scrollTop = 0;
        revealCredits();
      });
    }

    // Show keyboard focus on Tab, not on screenshot shortcuts.
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Tab') dialog.classList.remove('pointer-open');
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('.close')) {
        event.preventDefault();
        dialog.close();
      }
    });
    // Honour bookmarks from the previous site.
    if (location.hash === hash) {
      history.replaceState(null, '', location.pathname + location.search);
      dialog.showModal();
    }
  }
}

const languages = document.querySelector('.language-switch');
function dismissLanguages(event) {
  if (!languages.contains(event.target)) languages.open = false;
}
document.addEventListener('click', dismissLanguages);
document.addEventListener('focusin', dismissLanguages);
languages.addEventListener('keydown', event => {
  if (event.key === 'Escape' && languages.open) {
    languages.open = false;
    languages.querySelector('summary').focus();
  }
});

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const orientationAPI = window.DeviceOrientationEvent;
const canTilt = window.isSecureContext && orientationAPI && navigator.maxTouchPoints > 0;
const resetCovers = [];
let tiltActive = false;
let neutralTilt, frame, activeCover;
let permissionRequested = false;
let permissionDenied = false;

function centerTilt() {
  neutralTilt = null;
  cancelAnimationFrame(frame);
  frame = 0;
  if (activeCover) {
    activeCover.classList.remove('tilting');
    activeCover.style.removeProperty('--x');
    activeCover.style.removeProperty('--y');
    activeCover.style.removeProperty('--lift');
    activeCover = null;
  }
}

function followTilt({ beta, gamma }) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma) || document.hidden || frame) return;
  // Keep the normal reveal and mouse controls until we receive real readings.
  if (!tiltActive) {
    tiltActive = true;
    for (const reset of resetCovers) reset();
    selectCover();
  }
  if (!activeCover) return;
  const angle = screen.orientation?.angle ?? window.orientation ?? 0;
  if (!neutralTilt || neutralTilt.angle !== angle) neutralTilt = { beta, gamma, angle };
  // Map the screen's natural axes to its current orientation, including landscape.
  const radians = angle * Math.PI / 180;
  // At the landscape roll boundary the browser flips both Euler angles.
  const roll = gamma - neutralTilt.gamma;
  const dx = (roll + 270) % 180 - 90;
  const pitch = Math.abs(roll) > 90 ? 180 - beta : beta;
  const dy = (pitch - neutralTilt.beta + 540) % 360 - 180;
  const limit = degrees => Math.abs(degrees) < .6 ? 0 : Math.max(-1, Math.min(1, degrees / 15));
  const x = limit(dx * Math.cos(radians) + dy * Math.sin(radians));
  const y = limit(dy * Math.cos(radians) - dx * Math.sin(radians));
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!activeCover) return;
    activeCover.classList.add('tilting');
    activeCover.style.setProperty('--x', x.toFixed(2));
    activeCover.style.setProperty('--y', y.toFixed(2));
    activeCover.style.setProperty('--lift', Math.min(1, .65 + .35 * Math.hypot(x, y)).toFixed(2));
  });
}

function selectCover() {
  centerTilt();
  if (tiltActive && !document.hidden) {
    activeCover = document.querySelector('.program[open] :is(.art, .teaser)');
  }
}

function syncTilt() {
  if (permissionDenied || document.hidden || reducedMotion.matches) {
    window.removeEventListener('deviceorientation', followTilt);
    tiltActive = false;
    centerTilt();
  } else {
    window.addEventListener('deviceorientation', followTilt);
  }
}

if (canTilt) {
  syncTilt();
  document.addEventListener('visibilitychange', syncTilt);
  reducedMotion.addEventListener('change', syncTilt);
  if (typeof orientationAPI.requestPermission === 'function') {
    // Safari can only prompt during a user gesture. Never interrupt outgoing links.
    document.querySelector('#works').addEventListener('click', async event => {
      if (tiltActive || permissionRequested || reducedMotion.matches ||
          !event.target.closest('.program:not([open]) > summary')) return;
      permissionRequested = true;
      try {
        permissionDenied = await orientationAPI.requestPermission() !== 'granted';
        window.removeEventListener('deviceorientation', followTilt);
        syncTilt();
      } catch {
        // The existing reveal remains available when permission is blocked.
      }
    });
  }
}

for (const cover of document.querySelectorAll('.program .art, .program .teaser')) {
  const program = cover.closest('details');
  let sweep, settle;
  function pose(x, y, lift) {
    cover.style.setProperty('--x', x);
    cover.style.setProperty('--y', y);
    cover.style.setProperty('--lift', lift);
  }
  function reset() {
    clearTimeout(sweep);
    clearTimeout(settle);
    pose(0, 0, 0);
  }
  resetCovers.push(reset);
  function reveal() {
    if (tiltActive) return selectCover();
    reset();
    if (!program.open || reducedMotion.matches) return;
    pose(-.8, .4, 1);
    sweep = setTimeout(() => pose(.8, -.4, 1), 680);
    settle = setTimeout(reset, 1550);
  }
  program.addEventListener('toggle', reveal);
  if (program.open) {
    const photo = cover.querySelector('img');
    if (photo && !photo.complete) photo.addEventListener('load', reveal, { once: true });
    else requestAnimationFrame(reveal);
  }
  cover.addEventListener('pointermove', event => {
    if (tiltActive || event.pointerType !== 'mouse' || reducedMotion.matches) return;
    clearTimeout(sweep);
    clearTimeout(settle);
    const rect = cover.getBoundingClientRect();
    pose(2 * (event.clientX - rect.left) / rect.width - 1,
         2 * (event.clientY - rect.top) / rect.height - 1, 1);
  });
  cover.addEventListener('pointerleave', event => {
    if (!tiltActive && event.pointerType === 'mouse') reset();
  });
  reducedMotion.addEventListener('change', reset);
}
