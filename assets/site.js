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
const touchScreen = matchMedia('(pointer: coarse)');

for (const cover of document.querySelectorAll('.program .art, .program .teaser')) {
  const program = cover.closest('details');
  let sweep, settle, drift;
  let visible = false;
  function pose(x, y, lift) {
    cover.style.setProperty('--x', x);
    cover.style.setProperty('--y', y);
    cover.style.setProperty('--lift', lift);
  }
  function reset() {
    clearTimeout(sweep);
    clearTimeout(settle);
    clearInterval(drift);
    pose(0, 0, 0);
  }
  // The existing CSS easing blends these small updates between samples.
  function floatCover() {
    const start = performance.now();
    function update() {
      const t = (performance.now() - start) / 1000;
      const rect = cover.getBoundingClientRect();
      const scroll = (innerHeight - rect.top - rect.bottom) / (innerHeight + rect.height);
      pose(.68 * Math.sin(t * .62), .36 * Math.sin(t * .82) + .4 * scroll,
           .76 + .14 * Math.sin(t * .52));
    }
    update();
    drift = setInterval(update, 60);
  }

  function reveal() {
    reset();
    if (!program.open || reducedMotion.matches) return;
    if (touchScreen.matches) {
      if (visible && !document.hidden) floatCover();
      return;
    }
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
    if (touchScreen.matches || event.pointerType !== 'mouse' || reducedMotion.matches) return;
    clearTimeout(sweep);
    clearTimeout(settle);
    const rect = cover.getBoundingClientRect();
    pose(2 * (event.clientX - rect.left) / rect.width - 1,
         2 * (event.clientY - rect.top) / rect.height - 1, 1);
  });
  cover.addEventListener('pointerleave', event => {
    if (!touchScreen.matches && event.pointerType === 'mouse') reset();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (touchScreen.matches) reveal();
  }).observe(cover);
  document.addEventListener('visibilitychange', () => {
    if (touchScreen.matches) reveal();
  });
  touchScreen.addEventListener('change', reveal);
  reducedMotion.addEventListener('change', reveal);
}
