const navigation = document.querySelector('.site-nav');

if (navigation) {
  const toggle = navigation.querySelector('.nav-toggle');
  const menu = navigation.querySelector('.nav-links');
  const note = navigation.querySelector('.handle-note');
  const compactLayout = window.matchMedia('(max-width: 74rem)');

  function setMenuOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
  }

  function closeOutside(event) {
    if (!note.contains(event.target)) note.open = false;
    if (!toggle.contains(event.target) && !menu.contains(event.target)) setMenuOpen(false);
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) setMenuOpen(false);
  });
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  compactLayout.addEventListener('change', () => setMenuOpen(false));

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (note.open) {
      note.open = false;
      note.querySelector('summary').focus();
    } else if (toggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      toggle.focus();
    }
  });
}
