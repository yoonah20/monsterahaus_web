// Without native dialogs the links still lead to the in-page sections.
if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
  for (const panel of document.querySelectorAll('.panel')) {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', panel.getAttribute('aria-labelledby'));
    panel.before(dialog);
    dialog.append(panel);

    const lastProfile = panel.querySelector('.person:last-child');
    if (lastProfile) {
      // Follow the last row as it expands, including when another row collapses.
      const revealCredits = new ResizeObserver(() => {
        if (dialog.open && lastProfile.open) dialog.scrollTop = dialog.scrollHeight;
      });
      lastProfile.addEventListener('toggle', () => {
        if (lastProfile.open) revealCredits.observe(lastProfile);
        else revealCredits.disconnect();
      });
      dialog.addEventListener('close', () => revealCredits.disconnect());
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
        dialog.scrollTop = lastProfile?.open ? dialog.scrollHeight : 0;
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
