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
