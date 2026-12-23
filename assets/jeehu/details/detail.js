const detailSections = [...document.querySelectorAll('.detail-section[id]')];
const sectionLinks = [...document.querySelectorAll('.detail-index a')];
let scheduled = false;

function markDetailSection() {
  scheduled = false;
  const trigger = Math.min(240, innerHeight * .35);
  const section = detailSections.findLast(item => item.getBoundingClientRect().top <= trigger);
  for (const link of sectionLinks) {
    if (section && link.hash === `#${section.id}`) {
      if (link.hasAttribute('aria-current')) continue;
      link.setAttribute('aria-current', 'location');
      const index = link.parentElement;
      slideTo(index, link.offsetLeft - (index.clientWidth - link.offsetWidth) / 2, 320, curve(0, 0, .58, 1));
    } else link.removeAttribute('aria-current');
  }
}

window.addEventListener('scroll', () => {
  if (!scheduled) requestAnimationFrame(markDetailSection);
  scheduled = true;
}, {passive: true});
markDetailSection();

const groups = '.detail-card, .detail-panel, .detail-section .detail-timeline';
const pieces = '.detail-section h2, .detail-columns > p, .detail-more h2, .detail-more li, .detail-lead, .detail-quote, .detail-text > :not(h2), .detail-statement > p, .detail-media';
const rising = [...document.querySelectorAll(`${groups}, ${pieces}`)]
  .filter(item => !item.parentElement.closest(groups));
for (const item of rising) {
  // Neighbours in the same row follow one another; a text always follows its heading.
  const row = item.parentElement.matches('.detail-pair, .gallery-track, .detail-columns, .detail-three, .detail-mosaic, .detail-row');
  const order = row ? [...item.parentElement.children].indexOf(item) % 4 : Number(item.matches('.detail-text > *, .detail-side > .detail-media'));
  if (order) item.style.setProperty('--detail-stagger', `${order * 150}ms`);
}
watchEntrance(rising, 'detail-awaiting', 'detail-revealed', true);

// Reading down leaves only the page index; scrolling up brings the site menu back.
const indexBar = document.querySelector('.detail-index');
let lastY = scrollY;
function setSiteMenu() {
  const moved = scrollY - lastY;
  if (Math.abs(moved) < 8) return;
  lastY = scrollY;
  const stuck = indexBar.getBoundingClientRect().top <= topBar.clientHeight + 1;
  topBar.classList.toggle('is-away', moved > 0 && stuck && links.hidden === narrow.matches && !topBar.contains(document.activeElement));
}
window.addEventListener('scroll', setSiteMenu, {passive: true});
document.addEventListener('keydown', event => {
  if (event.key === 'Tab') topBar.classList.remove('is-away');
});

document.querySelector('main').addEventListener('focusin', event => {
  const entrance = event.target.closest('.detail-awaiting, .detail-revealed');
  if (!entrance) return;

  entrance.classList.remove('detail-awaiting');
  entrance.classList.add('detail-revealed', 'show-immediately');
});

const lightbox = document.querySelector('.detail-lightbox');
if (lightbox?.showModal) {
  const preview = lightbox.querySelector('img');
  const caption = lightbox.querySelector('figcaption');
  let opener;

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a.detail-zoom');
    if (!link) return;
    event.preventDefault();
    opener = link;
    preview.src = link.href;
    preview.alt = link.querySelector('img').alt;
    caption.textContent = link.closest('figure').querySelector('figcaption').textContent;
    lightbox.showModal();
  });

  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('close', () => {
    preview.removeAttribute('src');
    opener?.focus();
  });
}
