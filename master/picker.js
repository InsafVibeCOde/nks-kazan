// Keep the actual page (including its gallery and dialogs) in the frame.
// Only the installer section inside this preview is replaced.
const frame = document.querySelector('#stage iframe');
frame.addEventListener('load', async () => {
  const doc = frame.contentDocument;
  const stage = doc.querySelector('#master');
  const dialog = doc.querySelector('#panel');
  if (!stage || !dialog) return;
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('intro.css', location.href).href;
  const ready = new Promise(resolve => stylesheet.onload = stylesheet.onerror = resolve);
  doc.head.append(stylesheet);

  const [experience, plan, promise] = [...stage.querySelectorAll('p')].map(el => el.outerHTML);
  const phone = stage.querySelector('a').outerHTML;
  const title = stage.querySelector('h2').outerHTML;
  const variants = [
    () => `<div class="sketch">
      <div class="sketch-copy">
        ${title}
        ${experience}${plan}${promise}
        ${phone}
      </div>
      <img class="fixture" src="master/fixture.svg" width="700" height="590" alt="">
    </div>`,
    () => `<div class="spread">
      <div class="spread-copy">
        ${title}
        ${experience}${plan}${promise}
        ${phone}
      </div>
      <img class="spread-left" src="images/pendant.webp" width="2050" height="1537"
        alt="Подвесная люстра с матовыми плафонами над стеной с рельефным узором">
      <img class="spread-right" src="images/window.webp" width="960" height="1280"
        alt="Два световых трека и настенные светильники у окна">
    </div>`,
    () => `<div class="cove">
      <div class="cove-layout">
        <div class="cove-heading">${title}${phone}</div>
        <div class="cove-copy">${experience}${plan}${promise}</div>
      </div>
    </div>`
  ];

  new MutationObserver(() => frame.toggleAttribute('data-dialog', dialog.open))
    .observe(dialog, {attributes:true,attributeFilter:['open']});
  doc.addEventListener('keydown', e => {
    if (dialog.open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (!['1','2','3','ArrowRight','ArrowLeft','r','R'].includes(e.key)) return;
    if (e.key.startsWith('Arrow') && e.target.closest('.gallery')) return;
    e.preventDefault();
    e.stopPropagation();
    document.dispatchEvent(new KeyboardEvent('keydown', {key:e.key}));
  }, true);

  await ready;
  await doc.fonts.ready;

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

  function positionBlock() {
    const available = Math.max(0, frame.clientHeight - stage.offsetHeight);
    const gap = parseFloat(frame.contentWindow.getComputedStyle(doc.querySelector('#works')).paddingBottom);
    const above = gap + doc.querySelector('#more-works').offsetHeight + 16;
    // Keep the preceding button whole, or just out of sight.
    const top = available >= above + 32 ? above : Math.min(gap - 4, Math.round(available / 2));
    frame.contentWindow.scrollTo(0, stage.offsetTop - top);
  }

  function mount(i) {
    stage.innerHTML = variants[i]();
    positionBlock();
    frame.style.visibility = 'visible';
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
});
frame.src = '../?v=20#master';
