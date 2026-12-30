const header = document.querySelector('.header');
const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const panel = document.querySelector('#panel');
const stage = document.querySelector('.stage');
const images = [...stage.querySelectorAll('img')];
const full = document.querySelector('#full');
const lighting = [...document.querySelectorAll('[data-photo]')];
const projects = [...document.querySelectorAll('.project')];
const filters = [...document.querySelectorAll('[data-filter]')];
const caption = document.querySelector('#caption');
let viewerItems = null;
let viewerIndex = 0;
const labels = {
  photos: 'Наши работы',
  types: 'Виды потолков',
  measure: 'Бесплатный замер',
  price: 'Обсудить цену'
};
let current = 0;
const playback = document.querySelector('#playback');
const description = document.querySelector('#description');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const interval = 6000;
let rotating = !motion.matches;
const progress = document.querySelector('.progress');
const marks = images.map(() => {
  const segment = document.createElement('span');
  segment.append(document.createElement('i'));
  progress.append(segment);
  return segment;
});
let clock;
let pointerDown = false;
let heroVisible = true;
const observer = new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  schedule();
});
observer.observe(stage);


// One clock keeps the visible progress and the change of picture in sync.
function schedule() {
  const playing = rotating && heroVisible && !pointerDown && !document.hidden && !panel.open &&
    !nav.classList.contains('open');
  description.setAttribute('aria-live', playing ? 'off' : 'polite');
  if (!clock) return;
  if (playing) clock.play();
  else clock.pause();
}

function startInterval() {
  if (clock) {
    clock.onfinish = null;
    clock.cancel();
  }
  marks.forEach((mark, i) => {
    mark.classList.toggle('past', i < current);
    mark.classList.toggle('active', i === current);
  });
  clock = marks[current].firstElementChild.animate(
    {transform: ['scaleX(0)', 'scaleX(1)']}, {duration: interval, fill: 'both'}
  );
  clock.onfinish = () => showImage(current + 1, true);
  schedule();
}

function setPlayback(enabled) {
  rotating = enabled;
  playback.classList.toggle('paused', !enabled);
  playback.setAttribute('aria-label', enabled ? 'Остановить автопоказ' : 'Включить автопоказ');
  schedule();
}

playback.addEventListener('click', () => setPlayback(!rotating));
motion.addEventListener('change', () => {
  clearMotion();
  setPlayback(false);
});
document.addEventListener('visibilitychange', schedule);
document.querySelector('.gallery').addEventListener('focusin', event => {
  if (event.target.matches(':focus-visible')) setPlayback(false);
});

function endOpening() {
  document.body.classList.remove('opening');
}
window.setTimeout(endOpening, 1300);

function setMenu(open) {
  if (open === nav.classList.contains('open')) return;
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  schedule();
}

menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
window.matchMedia('(max-width: 1150px)').addEventListener('change', () => setMenu(false));

const statusText = document.querySelector('#status');
const wrap = index => (index + images.length) % images.length;
const translate = x => 'translate3d(' + x + 'px,0,0)';
const settle = {duration: 320, easing: 'cubic-bezier(.22,.72,.2,1)'};
let transitions = [];

function clearMotion() {
  transitions.forEach(animation => animation.cancel());
  transitions = [];
  images.forEach(photo => {
    photo.style.transform = '';
    photo.classList.remove('neighbor');
  });
}

function showImage(index, automatic = false, offset = 0) {
  const previous = images[current];
  const direction = Math.sign(index - current);
  current = wrap(index);
  const image = images[current];
  const title = image.dataset.title;
  clearMotion();
  if (previous !== image) endOpening();
  images.forEach(photo => {
    photo.classList.toggle('visible', photo === image);
    photo.setAttribute('aria-hidden', photo !== image);
  });
  if (previous !== image && !motion.matches && !panel.open) {
    // Keep the previous frame opaque underneath, avoiding a dark flash.
    previous.classList.add('neighbor');
    if (automatic) {
      transitions.push(image.animate({opacity:[0, 1]}, {duration:780, easing:'ease-in-out'}));
    } else {
      const width = direction * stage.clientWidth;
      transitions.push(
        previous.animate({transform:[translate(offset),translate(-width)]}, settle),
        image.animate({transform:[translate(width + offset),translate(0)]}, settle)
      );
    }
    transitions.push(statusText.animate({
      opacity:[0, 1], transform:['translateY(4px)','translateY(0)']
    }, {duration:260, easing:'ease-out'}));
  }
  stage.setAttribute('aria-label', title + '. Открыть фото целиком');
  statusText.textContent = title;
  document.querySelector('#position').textContent = ', ' + (current + 1) + ' из ' + images.length;
  if (panel.open && panel.dataset.active === 'photos') updateViewer();
  startInterval();
}

const easeOut = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim();
function reveal(element) {
  if (motion.matches) return;
  element.animate({opacity:[0,1],transform:['translateY(5px)','none']},
    {duration:220,easing:easeOut});
}

// Keep the last decoded image visible while the next file loads.
function switchPhoto(img, src, animate = true) {
  const parent = img.parentElement;
  const layer = parent.querySelector('.outgoing');
  if (img.src === new URL(src,document.baseURI).href) return;
  if (!animate || motion.matches) {
    layer?.remove();
  } else if (img.complete && img.naturalWidth) {
    layer?.remove();
    const previous = img.cloneNode();
    previous.removeAttribute('id');
    previous.className = 'outgoing';
    previous.alt = '';
    previous.loading = 'eager';
    parent.append(previous);
  }
  img.src = src;
  const previous = parent.querySelector('.outgoing');
  if (!previous) return;
  const requested = img.src;
  img.decode().then(() => {
    if (!previous.isConnected || img.src !== requested) return;
    const fade = previous.animate({opacity:[1,0]}, {duration:280,easing:'ease-out',fill:'forwards'});
    fade.onfinish = () => previous.remove();
  }).catch(() => {
    if (img.src === requested && img.complete) previous.remove();
  });
}

// The native summary still handles keyboard activation. Measure the actual
// height on each click, including when reversing an unfinished transition.
document.querySelectorAll('#faq details').forEach(details => {
  const summary = details.querySelector('summary');
  const answer = details.querySelector('p');
  let animation;
  let opening;
  summary.addEventListener('click', event => {
    if (motion.matches) return;
    event.preventDefault();
    opening = !(animation ? opening : details.open);
    const from = details.getBoundingClientRect().height;
    const opacity = details.open ? getComputedStyle(answer).opacity : 0;
    animation?.cancel();
    answer.getAnimations().forEach(a => a.cancel());
    details.open = opening;
    const to = details.getBoundingClientRect().height;
    details.open = true;
    const timing = {duration:opening ? 260 : 200,easing:easeOut};
    animation = details.animate({height:[from+'px',to+'px']},timing);
    answer.animate({opacity:[opacity,opening ? 1 : 0]},timing);
    animation.onfinish = () => {
      details.open = opening;
      animation = null;
    };
  });
});

function updateViewer() {
  const item = viewerItems ? viewerItems[viewerIndex] : images[current];
  switchPhoto(full, item.src, panel.open);
  if (panel.open) reveal(caption);
  full.alt = item.alt;
  caption.textContent = viewerItems ? item.title : item.dataset.title;
}

function moveBy(step) {
  if (panel.open && viewerItems) {
    viewerIndex = (viewerIndex + step + viewerItems.length) % viewerItems.length;
    updateViewer();
  } else {
    showImage(current + step);
  }
}

function openPanel(key, collection = null, index = 0) {
  if (nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
  panel.dataset.active = key;
  viewerItems = collection;
  viewerIndex = index;
  document.querySelector('#panel-title').textContent = collection === lightingPhotos ? labels.types : labels[key];
  panel.querySelectorAll('[data-pane]').forEach(pane => {
    pane.hidden = pane.dataset.pane !== key;
  });
  if (key === 'photos') updateViewer();
  if (!panel.open) panel.showModal();
  else reveal(panel.querySelector('[data-pane]:not([hidden])'));
  schedule();
  panel.scrollTop = 0;
  panel.querySelector('.close').focus({preventScroll:true});
}

panel.querySelector('.close').addEventListener('click', () => panel.close());
panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
});
panel.addEventListener('close', () => {
  if (!panel.open) panel.querySelector('.outgoing')?.remove();
  schedule();
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => openPanel(button.dataset.view));
});
const lightingPhotos = lighting.map(button => ({
  src: button.dataset.photo, title: button.textContent, alt: button.textContent
}));
const sample = document.querySelector('.sample');
let chosen = 0;
function chooseType(index) {
  chosen = index;
  const item = lightingPhotos[index];
  lighting.forEach((b,i) => b.setAttribute('aria-pressed', String(i === index)));
  const img = sample.querySelector('img');
  switchPhoto(img, item.src);
  reveal(sample.querySelector('figcaption'));
  img.alt = item.alt;
  sample.querySelector('button').setAttribute('aria-label', 'Увеличить — ' + item.title);
  sample.querySelector('figcaption').textContent = lighting[index].dataset.copy;
}
lighting.forEach((button, index) => button.addEventListener('click', () => chooseType(index)));
sample.querySelector('button').addEventListener('click', () => openPanel('photos', lightingPhotos, chosen));
chooseType(0);

const mobile = window.matchMedia('(max-width: 760px)');
const moreWorks = document.querySelector('#more-works');
const previewCount = () => mobile.matches ? 2 : 4;
let selection = projects;
let expanded = false;

function renderProjects() {
  const limit = previewCount();
  const compact = selection === projects && selection.length > limit;
  const shown = compact && !expanded ? selection.slice(0, limit) : selection;
  projects.forEach(button => {
    const hidden = button.hidden;
    button.hidden = !shown.includes(button);
    if (hidden && !button.hidden) reveal(button);
  });
  moreWorks.hidden = !compact;
  moreWorks.setAttribute('aria-expanded', expanded);
  moreWorks.textContent = expanded ? 'Свернуть' : 'Показать все работы';
  document.querySelector('#filter-status').textContent =
    'Показано ' + shown.length + ' из ' + selection.length;
}

moreWorks.addEventListener('click', () => {
  expanded = !expanded;
  renderProjects();
  if (expanded) {
    const firstNew = selection[previewCount()];
    firstNew.focus({preventScroll:true});
    firstNew.scrollIntoView({block:'nearest'});
  } else {
    moreWorks.scrollIntoView({block:'end'});
  }
});
mobile.addEventListener('change', renderProjects);
renderProjects();

filters.forEach(filter => {
  filter.addEventListener('click', () => {
    if (filter.getAttribute('aria-pressed') === 'true') return;
    filters.forEach(button => button.setAttribute('aria-pressed', button === filter));
    const kind = filter.dataset.filter;
    selection = kind === 'all' ? projects : projects.filter(item => item.dataset.kind.split(' ').includes(kind));
    expanded = false;
    renderProjects();
    reveal(document.querySelector('#projects'));
  });
});

projects.forEach(button => {
  button.addEventListener('click', () => {
    // The full viewer includes the entire selection, even when the preview is short.
    const photos = selection.map(item => {
      const {src, alt} = item.querySelector('img');
      return {src, alt, title:item.querySelector('.project-title').textContent};
    });
    openPanel('photos', photos, selection.indexOf(button));
  });
});

document.querySelector('#quote').addEventListener('click', () => {
  document.querySelector('#example').src = full.src;
  document.querySelector('#example-title').textContent = caption.textContent;
  openPanel('price');
});

document.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => moveBy(Number(button.dataset.step)));
});

document.addEventListener('keydown', event => {
  if ((!panel.open && (!heroVisible || event.target.closest('#works'))) || event.altKey || event.ctrlKey || event.metaKey ||
      (panel.open && panel.dataset.active !== 'photos') || nav.classList.contains('open')) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  moveBy(event.key === 'ArrowLeft' ? -1 : 1);
});

// Touch, pen and mouse share the gesture. Native vertical scroll and pinch stay enabled.
function enableSwipe(surface) {
  let drag;
  let blockClick = false;
  surface.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    blockClick = false;
    pointerDown = true;
    schedule();
    surface.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, offset:0,
            width:surface.clientWidth, time:event.timeStamp};
  });

  surface.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!blockClick) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      blockClick = true;
      endOpening();
      clearMotion();
      surface.classList.add('dragging');
    }
    drag.offset = Math.max(-drag.width, Math.min(dx, drag.width));
    if (motion.matches || surface !== stage) return;
    const side = dx < 0 ? 1 : -1;
    const neighbor = images[wrap(current + side)];
    images[wrap(current - side)].classList.remove('neighbor');
    neighbor.classList.add('neighbor');
    neighbor.style.transform = translate(drag.offset + side * drag.width);
    images[current].style.transform = translate(drag.offset);
  });

  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const {offset, width, time} = drag;
    drag = null;
    pointerDown = false;
    surface.classList.remove('dragging');
    const distance = Math.abs(offset);
    const flick = distance > 25 && event.timeStamp - time < 240;
    const change = event.type === 'pointerup' &&
      (distance > Math.min(width * .16, 96) || flick);
    if (change) {
      const step = offset < 0 ? 1 : -1;
      if (surface === stage) showImage(current + step, false, offset);
      else moveBy(step);
    } else if (offset && surface === stage && !motion.matches) {
      const side = offset < 0 ? 1 : -1;
      const neighbor = images[wrap(current + side)];
      clearMotion();
      neighbor.classList.add('neighbor');
      transitions.push(
        images[current].animate({transform:[translate(offset),translate(0)]}, settle),
        neighbor.animate({transform:[translate(offset + side * width),translate(side * width)]}, settle)
      );
    }
    schedule();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    surface.addEventListener(type, release);
  }
  surface.addEventListener('click', event => {
    if (blockClick && event.detail) event.stopImmediatePropagation();
    blockClick = false;
  }, true);
}
enableSwipe(stage);
enableSwipe(full);
setPlayback(rotating);
showImage(0);
