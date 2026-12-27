const header = document.querySelector('.header');
const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const panel = document.querySelector('#panel');
const stage = document.querySelector('.stage');
const images = [...stage.querySelectorAll('[data-title]')];
const full = document.querySelector('#full');
const lighting = [...document.querySelectorAll('[data-photo]')];
const projects = [...document.querySelectorAll('.project')];
const filters = [...document.querySelectorAll('[data-filter]')];
const caption = document.querySelector('#caption');
const selectedWork = document.querySelector('#selected-work');
let viewerItems = null;
let viewerIndex = 0;
const labels = {
  photos: 'Наши работы',
  types: 'Виды освещения',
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
  endOpening();
  clearMotion();
  setPlayback(false);
});
document.addEventListener('visibilitychange', schedule);
document.querySelector('.gallery').addEventListener('focusin', event => {
  if (event.target.matches(':focus-visible')) setPlayback(false);
});

function endOpening() {
  document.body.classList.remove('opening', 'lighting');
}

stage.addEventListener('animationend', event => {
  if (event.animationName === 'room-light' || event.animationName === 'wait-for-photo') endOpening();
});

async function startOpening() {
  if (motion.matches || (location.hash && location.hash !== '#top')) return endOpening();
  try {
    const mask = stage.querySelector('.light-mask');
    await images[0].decode();
    // Give the preloaded overlay at most 150 ms after the photo is available.
    const deadline = window.setTimeout(endOpening, 150);
    await mask.decode();
    window.clearTimeout(deadline);
    if (!document.body.classList.contains('opening')) return;
    document.body.classList.add('lighting');
    window.setTimeout(endOpening, 1100);
  } catch {
    endOpening();
  }
}
startOpening();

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
window.matchMedia('(max-width: 960px)').addEventListener('change', () => setMenu(false));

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
  if (panel.dataset.active === 'photos') updateViewer();
  startInterval();
}

let photoFade;
function updateViewer() {
  const item = viewerItems ? viewerItems[viewerIndex] : images[current];
  const changing = panel.open && full.src !== item.src;
  full.src = item.src;
  full.alt = item.alt;
  caption.textContent = viewerItems ? item.title : item.dataset.title;
  photoFade?.cancel();
  if (changing && !motion.matches) {
    photoFade = full.animate({opacity:[.55,1]}, {duration:200,easing:'ease-out'});
  }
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
  selectedWork.hidden = true;
  viewerItems = collection;
  viewerIndex = index;
  document.querySelector('#panel-title').textContent = collection === lightingPhotos ? labels.types : labels[key];
  panel.querySelectorAll('[data-pane]').forEach(pane => {
    pane.hidden = pane.dataset.pane !== key;
  });
  if (key === 'photos') updateViewer();
  if (!panel.open) panel.showModal();
  schedule();
  panel.scrollTop = 0;
  panel.querySelector('.close').focus();
}

panel.querySelector('.close').addEventListener('click', () => panel.close());
panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
});
panel.addEventListener('close', () => {
  if (!panel.open) delete panel.dataset.active;
  schedule();
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => openPanel(button.dataset.view));
});
const lightingPhotos = lighting.map(button => ({
  src: button.dataset.photo, title: button.textContent, alt: button.textContent
}));
lighting.forEach((button, index) => {
  button.addEventListener('click', () => openPanel('photos', lightingPhotos, index));
});

const mobile = window.matchMedia('(max-width: 760px)');
const moreWorks = document.querySelector('#more-works');
const previewCount = () => mobile.matches ? 2 : 4;
let selection = projects;
let expanded = false;

// Reveal once, without hiding content before JS or during a fast scroll.
const reveals = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    reveals.unobserve(entry.target);
    if (!motion.matches) entry.target.classList.add('seen');
  }
});
projects.forEach(project => reveals.observe(project.querySelector('.frame')));
reveals.observe(document.querySelector('.terms ul'));

function renderProjects() {
  const limit = previewCount();
  const compact = selection.length > limit;
  const shown = compact && !expanded ? selection.slice(0, limit) : selection;
  projects.forEach(button => {
    button.hidden = !shown.includes(button);
  });
  moreWorks.hidden = !compact;
  moreWorks.setAttribute('aria-expanded', expanded);
  moreWorks.querySelector('span').textContent = expanded ? 'Свернуть' : 'Показать все работы';
  document.querySelector('#filter-status').textContent =
    'Показано фотографий: ' + shown.length + ' из ' + selection.length;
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
    selection = kind === 'all' ? projects : projects.filter(item => item.dataset.kind === kind);
    expanded = false;
    renderProjects();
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
  selectedWork.hidden = false;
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

// Demo rates in rubles. Confirm with Fanis before launch.
const rates = { ceiling: 1000, spots: 500, pendants: 800, strips: 2000 };
const calculator = document.querySelector('#calculator');
const dimensions = document.querySelector('#dimensions');
const amount = document.querySelector('#amount');
const fmt = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 4}).format;
const money = value => fmt(Math.round(value * 100) / 100) + ' ₽';
document.querySelector('#demo-rate').textContent = fmt(rates.ceiling);

const lights = [...calculator.querySelectorAll('.light-row')].map(row => {
  const input = row.querySelector('input');
  const price = rates[input.id];
  const unit = input.id === 'strips' ? 'м' : 'шт.';
  const controls = row.querySelectorAll('button');
  controls.forEach(button => button.addEventListener('click', () => {
    const value = Number(input.value.replace(',', '.')) || 0;
    const delta = Number(button.dataset.change) * (unit === 'м' ? 0.5 : 1);
    input.value = fmt(Math.max(0, Math.min(999, value + delta)));
    recalculate();
  }));
  input.addEventListener('blur', () => {
    if (!input.value.trim()) input.value = '0';
    recalculate();
  });
  return {input, price, unit, controls, hint:row.querySelector('small')};
});

function readValue(field, min, max) {
  const raw = field.value.trim().replace(',', '.');
  const value = Number(raw);
  const pattern = field.inputMode === 'numeric' ? /^\d+$/ : /^\d+(\.\d{0,2})?$/;
  const valid = (pattern.test(raw) || (!raw && min === 0)) && value >= min && value <= max;
  field.setAttribute('aria-invalid', String(!valid));
  return valid ? value : NaN;
}

const fields = [...calculator.querySelectorAll('input')];
const roomList = calculator.querySelector('#rooms');
const removeRoom = calculator.querySelector('#remove-room');
const rooms = [];
let activeRoom;

function selectRoom(room) {
  activeRoom = room;
  for (const item of rooms) item.button.setAttribute('aria-pressed', String(item === room));
  fields.forEach((field, i) => field.value = room.values[i]);
  recalculate();
}

function addRoom() {
  const button = document.createElement('button');
  const room = {
    button,
    values: fields.map(field => {
      if (!rooms.length) return field.value;
      return field.closest('.counter') ? '0' : '';
    })
  };
  rooms.push(room);
  roomList.append(button);
  button.addEventListener('click', () => selectRoom(room));
  roomList.hidden = removeRoom.hidden = rooms.length === 1;
  selectRoom(room);
  if (rooms.length > 1) fields[0].focus();
}

removeRoom.addEventListener('click', () => {
  const index = rooms.indexOf(activeRoom);
  activeRoom.button.remove();
  rooms.splice(index, 1);
  roomList.hidden = removeRoom.hidden = rooms.length === 1;
  selectRoom(rooms[index] || rooms[index - 1]);
  fields[0].focus();
});

function recalculate() {
  const length = readValue(calculator.querySelector('#length'), 0.01, 1000);
  const width = readValue(calculator.querySelector('#width'), 0.01, 1000);
  const area = length * width;
  let total = area * rates.ceiling;
  for (const {input, price, unit, controls, hint} of lights) {
    const quantity = readValue(input, 0, 999);
    controls[0].disabled = quantity === 0;
    controls[1].disabled = quantity === 999;
    hint.textContent = Number.isNaN(quantity)
      ? (unit === 'м' ? 'От 0 до 999 м' : 'Целое число от 0 до 999')
      : money(price) + '/' + unit + (quantity ? ' · +' + money(price * quantity) : '');
    total += quantity * price;
  }
  Object.assign(activeRoom, {
    values: fields.map(field => field.value),
    area, perimeter: 2 * (length + width), total
  });
  let sum = 0, square = 0, perimeter = 0;
  rooms.forEach((room, index) => {
    const price = Number.isFinite(room.total) ? money(room.total) : '—';
    room.button.textContent = 'Комната ' + (index + 1) + ' · ' + price;
    sum += room.total;
    square += room.area;
    perimeter += room.perimeter;
  });
  const invalid = rooms.findIndex(room => !Number.isFinite(room.total));
  if (invalid !== -1) {
    dimensions.textContent = !area ? 'Введите длину и ширину от 0,01 до 1 000 м.'
      : !Number.isFinite(total) ? 'Проверьте параметры освещения.'
      : 'Проверьте данные комнаты № ' + (invalid + 1) + '.';
    amount.textContent = '';
    return;
  }
  dimensions.textContent = rooms.length > 1
    ? 'Итого по квартире · ' + fmt(square) + ' м²'
    : fmt(square) + ' м² · Периметр ' + fmt(perimeter) + ' м';
  amount.textContent = '≈ ' + money(sum);
}
calculator.addEventListener('input', recalculate);
calculator.querySelector('#add-room').addEventListener('click', addRoom);
addRoom();
