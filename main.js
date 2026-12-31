const header = document.querySelector('.header');
const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const write = header.querySelector('.write');
const panel = document.querySelector('#panel');
const full = document.querySelector('#full');
const projects = [...document.querySelectorAll('.project')];
const filters = [...document.querySelectorAll('[data-filter]')];
const caption = document.querySelector('#caption');
let viewerItems = null;
let viewerIndex = 0;
const labels = {
  photos: 'Наши работы',
  measure: 'Бесплатный замер',
  estimate: 'Обсудить расчёт',
  price: 'Обсудить цену'
};
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
function setMenu(open) {
  if (open === nav.classList.contains('open')) return;
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}

menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
write.addEventListener('toggle', () => {
  if (write.open) reveal(write.querySelector('.write-links'));
});
write.addEventListener('focusout', event => {
  if (event.relatedTarget && !write.contains(event.relatedTarget)) write.open = false;
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
  if (write.open && (!write.contains(event.target) || event.target.closest('a'))) write.open = false;
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && write.open) {
    write.open = false;
    write.querySelector('summary').focus();
  }
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
window.matchMedia('(max-width: 1150px)').addEventListener('change', () => setMenu(false));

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
  const item = viewerItems[viewerIndex];
  switchPhoto(full, item.src, panel.open);
  if (panel.open) reveal(caption);
  full.alt = item.alt;
  const note = document.querySelector('#solution-note');
  note.hidden = !item.note;
  note.textContent = item.note || '';
  caption.textContent = item.title;
}

function moveBy(step) {
  if (panel.open && viewerItems) {
    viewerIndex = (viewerIndex + step + viewerItems.length) % viewerItems.length;
    updateViewer();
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
  document.querySelector('#panel-title').textContent = collection?.[index]?.category || labels[key];
  panel.querySelectorAll('[data-pane]').forEach(pane => {
    pane.hidden = pane.dataset.pane !== key;
  });
  if (key === 'photos') updateViewer();
  if (!panel.open) panel.showModal();
  else reveal(panel.querySelector('[data-pane]:not([hidden])'));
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
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => openPanel(button.dataset.view));
});
// Without JavaScript the three collections remain readable in sequence.
const catalogSwitch = document.querySelector('.catalog-switch');
const categories = [...catalogSwitch.querySelectorAll('button')];
const groups = categories.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
categories.forEach((tab, index) => {
  const group = groups[index];
  group.hidden = index !== 0;
  const entries = [...group.querySelectorAll('[data-photo]')];
  const photos = entries.map(entry => ({
    category: tab.textContent,
    src: entry.dataset.photo,
    alt: entry.querySelector('img').alt,
    title: entry.querySelector('.solution-title').textContent,
    note: entry.querySelector('.solution-copy').textContent
  }));
  entries.forEach((entry, i) => {
    entry.addEventListener('click', () => openPanel('photos', photos, i));
  });
  tab.addEventListener('click', () => {
    if (!group.hidden) return;
    categories.forEach((control, i) => {
      control.setAttribute('aria-pressed', String(i === index));
      groups[i].hidden = i !== index;
    });
    reveal(group);
  });
});
catalogSwitch.hidden = false;

const variants = [...document.querySelectorAll('.variants button')];
const lightButtons = [...document.querySelectorAll('[data-light]')];
const example = document.querySelector('.light-example');
const views = variants.map(button => {
  const {src, alt} = button.querySelector('img');
  return {src, alt, title:'Borzz 30 Line · ' + alt};
});
let chosen = 0;
function chooseView(index) {
  chosen = index;
  const item = views[index];
  const img = example.querySelector('img');
  switchPhoto(img, item.src);
  img.alt = item.alt;
  variants.forEach((button,i) => button.setAttribute('aria-pressed', String(i === index)));
  lightButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.light === (index === 0 ? 'on' : 'off')));
  });
}
variants.forEach((button,i) => button.addEventListener('click', () => chooseView(i)));
lightButtons.forEach(button => button.addEventListener('click', () => chooseView(button.dataset.light === 'on' ? 0 : 1)));
const lightOptions = document.querySelector('.light-options');
const topics = [...lightOptions.querySelectorAll('button')];
const lightNote = document.querySelector('#light-note');
const borzzNote = lightNote.textContent;
const fittings = topics.slice(1).map(button => ({
  category: 'Освещение', title: button.textContent, src: button.dataset.photo,
  alt: button.dataset.alt, note: button.dataset.note
}));
let activeTopic = 0;
topics.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (index === activeTopic) return;
    activeTopic = index;
    topics.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    document.querySelector('.variants').hidden = index !== 0;
    document.querySelector('.lighting-toggle').hidden = index !== 0;
    const photo = index === 0 ? views[chosen] : fittings[index - 1];
    const img = example.querySelector('img');
    switchPhoto(img, photo.src);
    img.alt = photo.alt;
    example.setAttribute('aria-label', 'Увеличить фото — ' + button.textContent);
    lightNote.textContent = photo.note || borzzNote;
    reveal(lightNote);
  });
});
lightOptions.hidden = false;
example.addEventListener('click', () => {
  if (activeTopic === 0) openPanel('photos', views, chosen);
  else openPanel('photos', fittings, activeTopic - 1);
});

const mobile = window.matchMedia('(max-width: 760px)');
const moreWorks = document.querySelector('#more-works');
const previewCount = () => mobile.matches ? 2 : 3;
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
  document.querySelector('#projects').classList.toggle('overview', compact && !expanded);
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
    firstNew.scrollIntoView({block:'center'});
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

const linkField = document.querySelector('#photo-link');
const linkStatus = document.querySelector('#photo-status');
document.querySelector('#copy-photo').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(linkField.value);
    linkStatus.textContent = 'Ссылка скопирована';
  } catch {
    linkField.hidden = false;
    linkField.focus();
    linkField.select();
    linkField.setSelectionRange(0,linkField.value.length);
    linkStatus.textContent = 'Скопируйте выделенную ссылку вручную.';
  }
});

document.querySelector('#quote').addEventListener('click', () => {
  linkField.value = full.src;
  linkField.hidden = true;
  linkStatus.textContent = '';
  document.querySelector('#example').src = full.src;
  document.querySelector('#example-title').textContent = caption.textContent;
  openPanel('price');
});

document.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => moveBy(Number(button.dataset.step)));
});

document.addEventListener('keydown', event => {
  if (!panel.open || panel.dataset.active !== 'photos' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  moveBy(event.key === 'ArrowLeft' ? -1 : 1);
});

// Native vertical scrolling and pinch zoom stay available in the viewer.
let drag;
full.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  full.setPointerCapture(event.pointerId);
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp};
});
full.addEventListener('pointerup', event => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  const threshold = event.timeStamp - drag.time < 240 ? 25 : Math.min(full.clientWidth * .16, 96);
  if (Math.abs(dx) > Math.max(threshold, Math.abs(dy) * 1.25)) moveBy(dx < 0 ? 1 : -1);
  drag = null;
});
full.addEventListener('lostpointercapture', () => { drag = null; });

// Keep the finished room visible if the drawing is unavailable.
const study = document.querySelector('.study');
const drawing = study.querySelector('.drawing');
const split = study.querySelector('input');
function updateStudy() {
  study.style.setProperty('--split', split.value + '%');
  split.setAttribute('aria-valuetext', 'Эскиз ' + split.value + '%, фото ' + (100 - split.value) + '%');
}
function enableStudy() {
  updateStudy();
  study.querySelector('.study-controls').hidden = false;
  split.addEventListener('input', updateStudy);
}
if (drawing.complete && drawing.naturalWidth) enableStudy();
else drawing.addEventListener('load', enableStudy, {once:true});
