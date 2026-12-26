const detailSections = [...document.querySelectorAll('.detail-section[id]')];
const indexBar = document.querySelector('.detail-index');
const indexTrack = indexBar.querySelector('.detail-index-track');
const sectionLinks = [...indexTrack.querySelectorAll('a')];

if (document.body.dataset.story === 'pawprint') {
  function syncIndexEdges() {
    const last = indexTrack.scrollWidth - indexTrack.clientWidth;
    indexBar.classList.toggle('can-scroll-left', indexTrack.scrollLeft > 1);
    indexBar.classList.toggle('can-scroll-right', indexTrack.scrollLeft < last - 1);
  }
  indexTrack.addEventListener('scroll', syncIndexEdges, {passive: true});
  new ResizeObserver(syncIndexEdges).observe(indexTrack);
  document.fonts.ready.then(syncIndexEdges);
  syncIndexEdges();
}
let scheduled = false;

function markDetailSection() {
  scheduled = false;
  const trigger = Math.min(240, innerHeight * .35);
  const section = detailSections.findLast(item => item.getBoundingClientRect().top <= trigger);
  for (const link of sectionLinks) {
    if (section && link.hash === `#${section.id}`) {
      if (link.hasAttribute('aria-current')) continue;
      link.setAttribute('aria-current', 'location');
      if (indexTrack.scrollWidth > indexTrack.clientWidth) {
        slideTo(indexTrack, link.offsetLeft - (indexTrack.clientWidth - link.offsetWidth) / 2, 320, curve(0, 0, .58, 1));
      }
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
const rowGroups = '.detail-pair, .gallery-track, .detail-columns, .detail-three, .detail-mosaic, .detail-row';
const risingItems = new Set(rising);

function prepareDetailEntrance(item, trigger) {
  const parent = item.parentElement;
  const box = item.getBoundingClientRect();
  const stickyBottom = indexBar.getBoundingClientRect().bottom;
  const scrollTrack = parent.matches('.gallery-track') ? parent.getBoundingClientRect() : null;
  const left = Math.max(0, scrollTrack?.left ?? 0);
  const right = Math.min(innerWidth, scrollTrack?.right ?? innerWidth);
  if (box.bottom <= Math.min(stickyBottom, innerHeight * .25) || box.right <= left || box.left >= right) return false;

  if (parent.matches(rowGroups)) {
    let neighbors = 0;
    for (let sibling = item.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (!risingItems.has(sibling) || item.offsetParent !== sibling.offsetParent || Math.abs(item.offsetTop - sibling.offsetTop) > 4) continue;
      const other = sibling.getBoundingClientRect();
      if (other.right > left && other.left < right && other.top < trigger && other.bottom > Math.min(stickyBottom, innerHeight * .25)) neighbors++;
    }
    if (neighbors) item.style.setProperty('--detail-stagger', `${Math.min(neighbors, 2) * 70}ms`);
  }
  return true;
}

watchEntrance(rising, 'detail-awaiting', 'detail-revealed', true, prepareDetailEntrance);
for (const track of document.querySelectorAll('.detail-section .gallery-track, .detail-more .gallery-track')) {
  track.addEventListener('scroll', scheduleProgress, {passive: true});
}

// Reading down leaves only the page index; scrolling up brings the site menu back.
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
    const sourceCaption = link.closest('figure').querySelector('figcaption');
    caption.textContent = sourceCaption.querySelector('.detail-concept-use')
      ? sourceCaption.firstChild.textContent.trim()
      : sourceCaption.textContent;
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

const detailVideos = [...document.querySelectorAll('.detail-media video')];
if (detailVideos.length) {
  function pauseVideo(video) {
    if (!video.paused) video.pause();
  }

  function pauseOutsideViewport(video) {
    if (video.paused || video.webkitDisplayingFullscreen || document.fullscreenElement?.contains(video)) return;

    const box = video.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= document.documentElement.clientHeight ||
        box.right <= 0 || box.left >= document.documentElement.clientWidth) {
      pauseVideo(video);
    }
  }

  const viewportObserver = new IntersectionObserver(entries => {
    for (const {target, intersectionRatio} of entries) {
      if (intersectionRatio === 0) pauseOutsideViewport(target);
    }
  });

  for (const video of detailVideos) {
    viewportObserver.observe(video);
    video.addEventListener('play', () => {
      if (video.paused) return;
      if (document.hidden) pauseVideo(video);
      else pauseOutsideViewport(video);

      if (!video.paused) {
        for (const other of detailVideos) {
          if (other !== video) pauseVideo(other);
        }
      }
    });
    video.addEventListener('webkitendfullscreen', () => pauseOutsideViewport(video));
  }

  document.addEventListener('fullscreenchange', () => detailVideos.forEach(pauseOutsideViewport));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) detailVideos.forEach(pauseVideo);
  });
  window.addEventListener('pagehide', () => detailVideos.forEach(pauseVideo));
}
