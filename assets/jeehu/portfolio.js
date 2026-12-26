const menu = document.querySelector('.menu');
const links = document.querySelector('.nav');
const narrow = matchMedia('(max-width: 760px)');

function toggleMenu(open) {
  menu.hidden = !narrow.matches;
  menu.setAttribute('aria-expanded', String(open));
  links.hidden = narrow.matches && !open;
}
toggleMenu(false);
narrow.addEventListener('change', () => toggleMenu(false));
menu.addEventListener('click', () => toggleMenu(links.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden && !links.hidden) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (event.target !== menu) toggleMenu(false);
});
window.addEventListener('pageshow', () => toggleMenu(false));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const heroStage = hero?.querySelector('.hero-stage');

// The curves the browser uses for cubic-bezier(), for motion driven from script.
function curve(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  return x => {
    let low = 0, high = 1;
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < x) low = middle; else high = middle;
    }
    return at(y1, y2, high);
  };
}
const inOut = x => x < .5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2;

function slideTo(track, left, duration, ease) {
  const from = track.scrollLeft;
  const to = Math.max(0, Math.min(left, track.scrollWidth - track.clientWidth));
  if (reduced.matches || from === to) return track.scrollTo({left: to, behavior: 'instant'});
  const start = performance.now();
  const run = track.sliding = {};
  track.style.scrollSnapType = 'none';
  requestAnimationFrame(function step(now) {
    if (track.sliding !== run) return;
    const part = Math.min(1, Math.max(0, (now - start) / duration));
    track.scrollTo({left: from + (to - from) * ease(part), behavior: 'instant'});
    if (part < 1) return requestAnimationFrame(step);
    track.style.scrollSnapType = '';
    track.sliding = null;
  });
}

function setupFilm() {
  const scenes = [...hero.querySelectorAll('.scene')];
  const sceneButtons = [...hero.querySelectorAll('.timeline button')];
  const toggle = hero.querySelector('.play');
  const sceneDuration = 3500, zoomDuration = 7000;
  const fadeCurve = curve(.25, .1, .25, 1), zoomCurve = curve(.61, 1, .88, 1);
  let current = 0, elapsed = 0, previous = 0, stalled = 0, frame;
  const fadeDelay = 150, fadeDuration = 750;
  let fadeElapsed = fadeDuration;
  let outgoingScene;
  let playing = !reduced.matches, onScreen = true;
  const running = () => playing && onScreen && !document.hidden;
  function paint() {
    const scene = scenes[current];
    const fraction = Math.min(1, elapsed / sceneDuration);
    sceneButtons[current].style.setProperty('--played', playing ? Math.max(.1, fraction) : 1);
    if (reduced.matches) {
      scene.style.removeProperty('--scene-opacity');
      outgoingScene?.classList.remove('leaving');
      outgoingScene = undefined;
      return;
    }
    if (outgoingScene) {
      const fade = Math.max(0, (fadeElapsed - fadeDelay) / (fadeDuration - fadeDelay));
      scene.style.setProperty('--scene-opacity', fade === 1 ? 1 : fadeCurve(fade));
      if (fade === 1) {
        outgoingScene.classList.remove('leaving');
        outgoingScene = undefined;
      }
    }
    scene.style.scale = 1 + .05 * zoomCurve(Math.min(1, elapsed / zoomDuration));
  }
  function tick(now) {
    if (!running()) return;
    const delta = Math.min(100, now - (previous || now));
    fadeElapsed = Math.min(fadeDuration, fadeElapsed + delta);
    const scene = scenes[current];
    if (scene.tagName === 'VIDEO' && stalled < 4500) {
      const mediaTime = scene.currentTime * 1000;
      stalled = mediaTime > elapsed ? 0 : stalled + delta;
      elapsed = scene.ended ? sceneDuration : mediaTime;
    } else {
      // A blocked video still has a poster and a working next scene.
      elapsed += delta;
    }
    previous = now;
    if (elapsed >= sceneDuration) return select((current + 1) % scenes.length);
    paint();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    const scene = scenes[current];
    if (scene.tagName === 'VIDEO') {
      if (running()) scene.play().catch(() => {});
      else scene.pause();
    }
    toggle.classList.toggle('paused', !playing);
    toggle.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    paint();
    if (running()) frame = requestAnimationFrame(tick);
  }
  function select(i) {
    const outgoing = scenes[current];
    outgoingScene?.classList.remove('leaving');
    outgoingScene = undefined;
    outgoing.pause?.();
    if (i !== current) {
      if (!reduced.matches && running()) {
        outgoing.classList.add('leaving');
        outgoingScene = outgoing;
        fadeElapsed = 0;
      }
      outgoing.classList.remove('active');
    }
    sceneButtons[current].setAttribute('aria-pressed', 'false');
    current = i;
    elapsed = stalled = 0;
    const next = scenes[i];
    next.style.removeProperty('--scene-opacity');
    if (next.tagName === 'VIDEO') {
      next.preload = 'auto';
      next.currentTime = 0;
    }
    next.classList.add('active');
    sceneButtons[current].setAttribute('aria-pressed', 'true');
    sync();
  }
  hero.querySelector('.player').hidden = false;
  sceneButtons.forEach((button, i) => button.addEventListener('click', () => {
    if (current !== i) select(i);
  }));
  toggle.addEventListener('click', () => { playing = !playing; sync(); });
  reduced.addEventListener('change', () => {
    playing = !reduced.matches;
    scenes.forEach(s => s.style.scale = '');
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }).observe(hero);
  sync();
}

if (hero) {
  hero.classList.add('has-scroll-shrink');
  setupFilm();
}

const scrollEntrances = [];
let pending = false;

function watchEntrance(elements, waitingClass, playedClass, once = false, prepare) {
  for (const element of elements) {
    element.classList.add(waitingClass);
    scrollEntrances.push({element, waitingClass, playedClass, once, prepare});
  }
  scheduleProgress();
}

function updateEntrances() {
  if (document.hidden || reduced.matches) return;

  const viewport = document.documentElement.clientHeight;
  const atTop = scrollY <= 2;
  const atEnd = scrollY + viewport >= document.documentElement.scrollHeight - 2;

  for (const {element, waitingClass, playedClass, once, prepare} of scrollEntrances) {
    const top = element.getBoundingClientRect().top;
    const waiting = element.classList.contains(waitingClass) && !element.classList.contains(playedClass);
    const focused = element.matches(':focus-within');
    const trigger = atEnd ? viewport : viewport * .85;

    if (waiting && (top < trigger || focused)) {
      if (!focused && prepare && !prepare(element, trigger)) continue;
      if (focused && waitingClass === 'reveal') element.classList.add('show-immediately');
      element.classList.add(playedClass);
      if (waitingClass !== 'reveal') element.classList.remove(waitingClass);
    } else if (!once && !waiting && !focused && (top >= viewport || (atTop && top >= trigger))) {
      element.classList.remove(playedClass, 'show-immediately');
      element.classList.add(waitingClass);
    }
  }
}

watchEntrance(document.querySelectorAll('.activity-grid li, .album, .highlight-grid li, .story-section'), 'reveal', 'visible');
watchEntrance(document.querySelectorAll('.life-picture, .life-fact, .profile-photo'), 'awaiting-entrance', 'play-entrance');

if (hero) {
  watchEntrance(
    document.querySelectorAll('.profile-copy > h2, .profile-copy > p:first-of-type, .life-stories > h2, .activity-panel > h2'),
    'text-awaiting', 'text-entered'
  );

  document.querySelector('main').addEventListener('focusin', event => {
    const group = event.target.closest('.activity-grid li, .album, .highlight-grid li') || event.target;
    for (const panel of group.querySelectorAll('.reveal')) {
      panel.classList.add('visible', 'show-immediately');
    }
    if (group.classList.contains('reveal')) {
      group.classList.add('visible', 'show-immediately');
    }
    for (const text of [group, ...group.querySelectorAll('.text-awaiting, .text-entered')]) {
      text.classList.remove('text-awaiting', 'text-entered');
    }
  });
}

const topBar = document.querySelector('.top');
const darkBand = document.querySelector('.activity-panel');
function progress() {
  pending = false;
  updateEntrances();
  if (hero) {
    const bounds = hero.getBoundingClientRect();
    const travel = hero.offsetHeight - heroStage.offsetHeight;
    if (travel > 0 && !reduced.matches) {
      const step = Math.min(1, Math.max(0, -bounds.top / travel));
      const eased = step * step * (3 - 2 * step);
      hero.style.setProperty('--hero-shrink', eased.toFixed(4));
    }
    const band = darkBand.getBoundingClientRect();
    const middle = topBar.clientHeight / 2;
    topBar.classList.toggle('over-hero', bounds.bottom > topBar.clientHeight || (band.top < middle && band.bottom > middle));
  } else {
    document.body.style.setProperty('--read', scrollY / Math.max(1,document.documentElement.scrollHeight-innerHeight));
  }
}
function scheduleProgress() {
  if (!pending) requestAnimationFrame(progress);
  pending = true;
}
window.addEventListener('scroll', scheduleProgress, {passive:true});
window.addEventListener('resize', scheduleProgress);
window.addEventListener('pageshow', scheduleProgress);
window.addEventListener('load', scheduleProgress);
document.addEventListener('visibilitychange', scheduleProgress);
reduced.addEventListener('change', scheduleProgress);

const album = document.querySelector('.album');
if (album) {
  const next = album.querySelector('.album-next');
  next.hidden = false;
  next.addEventListener('click', () => {
    const [first, second, front] = album.querySelectorAll('img');
    album.insertBefore(front, first);
    album.querySelector('.caption').textContent = second.alt;
    if (!reduced.matches) {
      second.animate([
        {transform:'translateX(13%) rotate(12deg)'},
        {transform:'translate(9%, -9%) rotate(4deg)', offset:.45},
        {transform:'rotate(-2deg)'}
      ],{duration:500,easing:'cubic-bezier(.45,0,.55,1)'});
    }
  });
}

for (const gallery of document.querySelectorAll('.gallery')) {
  const track = gallery.querySelector('.gallery-track');
  const controls = document.createElement('div');
  controls.className = 'gallery-controls';
  const [back, forward] = [['Previous', 'gallery-back', -1], ['Next', 'gallery-forward', 1]].map(([label, name, direction]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = name;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const step = track.children[1].offsetLeft - track.children[0].offsetLeft;
      const place = track.scrollLeft / step;
      const card = direction > 0 ? Math.floor(place + .02) + 1 : Math.ceil(place - .02) - 1;
      if (!track.sliding) slideTo(track, card * step, 500, inOut);
    });
    controls.append(button);
    return button;
  });
  function syncControls() {
    const end = track.scrollWidth - track.clientWidth;
    controls.hidden = end <= 2;
    back.setAttribute('aria-disabled', String(track.scrollLeft <= 2));
    forward.setAttribute('aria-disabled', String(track.scrollLeft >= end - 2));
  }
  gallery.append(controls);
  track.addEventListener('scroll', syncControls, {passive: true});
  new ResizeObserver(syncControls).observe(track);
  syncControls();
}
