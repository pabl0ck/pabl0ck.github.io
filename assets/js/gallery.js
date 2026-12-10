const gallery = document.querySelector('.photo-gallery');
const viewer = document.querySelector('.photo-viewer');

if (gallery && viewer && typeof viewer.showModal === 'function') {
  const links = [...gallery.querySelectorAll('.photo-link')];
  const picture = viewer.querySelector('.viewer-image');
  const title = viewer.querySelector('#viewer-title');
  const caption = viewer.querySelector('#viewer-caption');
  const position = viewer.querySelector('[data-photo-position]');
  let current = 0;

  function showPhoto(index) {
    current = (index + links.length) % links.length;
    const link = links[current];
    const figure = link.closest('figure');
    picture.alt = link.querySelector('img').alt;
    picture.src = link.href;
    title.textContent = figure.querySelector('h3').textContent;
    caption.textContent = figure.querySelector('figcaption p').textContent;
    position.textContent = figure.querySelector('time').textContent + ' · ' + (current + 1) + ' / ' + links.length;
  }

  links.forEach((link, index) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showPhoto(index);
      viewer.showModal();
    });
  });
  viewer.querySelector('[data-photo-prev]').addEventListener('click', () => showPhoto(current - 1));
  viewer.querySelector('[data-photo-next]').addEventListener('click', () => showPhoto(current + 1));
  viewer.querySelector('[data-photo-close]').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showPhoto(current + (event.key === 'ArrowRight' ? 1 : -1));
  });
}
