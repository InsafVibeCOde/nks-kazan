const themes = ['studio', 'frame', 'album'];
const variants = themes.map(name => () => '<iframe title="Сайт НКС" data-theme="' + name + '" src="../?v=19"></iframe>');

document.querySelector('#stage').addEventListener('load', async event => {
  const frame = event.target;
  if (frame.tagName !== 'IFRAME') return;
  const theme = frame.dataset.theme;
  const doc = frame.contentDocument;
  const dialog = doc.querySelector('#panel');
  if (!dialog) return;
  const style = doc.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL(theme + '.css', location.href).href;
  const ready = new Promise(resolve => style.onload = style.onerror = resolve);
  doc.head.append(style);

  new MutationObserver(() => frame.toggleAttribute('data-dialog', dialog.open))
    .observe(dialog, {attributes:true,attributeFilter:['open']});
  doc.addEventListener('keydown', e => {
    if (dialog.open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!['1','2','3','ArrowRight','ArrowLeft','r','R'].includes(e.key)) return;
    if (e.key.startsWith('Arrow') && e.target.closest('.gallery')) return;
    e.preventDefault();
    e.stopPropagation();
    document.dispatchEvent(new KeyboardEvent('keydown', {key:e.key}));
  }, true);

  const stage = doc.querySelector('.stage');
  if (theme === 'album') {
    const next = doc.createElement('button');
    next.className = 'next-photo';
    const preview = doc.createElement('img');
    preview.alt = '';
    next.append(preview);
    doc.querySelector('.gallery').append(next);
    const sync = () => {
      const image = stage.querySelector('.visible').nextElementSibling || stage.firstElementChild;
      preview.src = image.src;
      next.setAttribute('aria-label', 'Дальше — ' + image.dataset.title);
    };
    next.addEventListener('click', () => doc.querySelector('.controls [data-step="1"]').click());
    new MutationObserver(sync).observe(stage, {attributes:true, attributeFilter:['aria-label']});
    sync();
  }
  if (theme === 'studio') doc.querySelector('.controls [data-step="1"]').click();
  await ready;
  await doc.fonts.ready;
  if (!frame.isConnected) return;
  frame.style.visibility = 'visible';
  if (['#works','#master','#process'].includes(location.hash))
    doc.querySelector(location.hash).scrollIntoView();
}, true);

// `variants` is an array of render functions, one per variant, in picker order.
const stage = document.getElementById('stage');
const picker = document.querySelector('.proto-picker');
const highlight = picker.querySelector('.proto-picker-highlight');
const items = [...picker.querySelectorAll('.proto-picker-item:not(.proto-picker-replay)')];
const replay = picker.querySelector('.proto-picker-replay');
let current = 0;

function moveHighlight() {
  const el = items[current];
  highlight.style.width = el.offsetWidth + 'px';
  highlight.style.transform = `translateX(${el.offsetLeft}px)`;
}

function mount(i) {
  stage.innerHTML = '';
  // Clear first, render next frame, so entrance animations re-run.
  requestAnimationFrame(() => { stage.innerHTML = variants[i](); });
}

function setActive(i) {
  if (i < 0 || i >= variants.length) return;
  current = i;
  items.forEach((el, j) => {
    el.toggleAttribute('data-active', j === i);
    if (j === i) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  });
  moveHighlight();
  const url = new URL(location);
  url.searchParams.set('v', i + 1);
  history.replaceState(null, '', url);
  mount(i);
}

items.forEach((el, i) => el.addEventListener('click', () => setActive(i)));
replay?.addEventListener('click', () => mount(current));
window.addEventListener('resize', moveHighlight);

document.addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const num = parseInt(e.key, 10);
  if (num >= 1 && num <= variants.length) setActive(num - 1);
  else if (e.key === 'ArrowRight') setActive((current + 1) % variants.length);
  else if (e.key === 'ArrowLeft') setActive((current - 1 + variants.length) % variants.length);
  else if (e.key === 'r' || e.key === 'R') mount(current);
});

const initial = Number(new URLSearchParams(location.search).get('v')) - 1;
setActive(variants[initial] ? initial : 0);
// Enable the slide only after first paint, so load doesn't animate.
requestAnimationFrame(() => requestAnimationFrame(() => picker.setAttribute('data-ready', '')));
