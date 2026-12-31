// Временные цены в рублях. Заменить после согласования.
(() => {
  const rates = { ceiling: 1000, spots: 500, pendants: 800, strips: 2000 };
  const root = document.querySelector('#calculator');
  const find = selector => root.querySelector(selector);
  const fmt = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:4}).format;
  const money = value => fmt(Math.round(value)) + ' ₽';
  const edit = n => String(n).replace('.', ',');
  const inputs = [...root.querySelectorAll('input')];
  const rooms = [];
  let current;

  find('#ceiling-rate').textContent = money(rates.ceiling) + '/м²';

  function read(input, min, max) {
    const raw = input.value.trim().replace(',', '.');
    const number = Number(raw);
    const format = input.inputMode === 'numeric' ? /^\d+$/ : /^\d+(\.\d{0,2})?$/;
    const ok = (format.test(raw) || (!raw && min === 0)) && number >= min && number <= max;
    input.setAttribute('aria-invalid', String(!ok));
    return ok ? number : NaN;
  }

  const lights = [...root.querySelectorAll('.light-row')].map(row => {
    const input = row.querySelector('input');
    const buttons = row.querySelectorAll('button');
    const step = input.id === 'strips' ? 0.5 : 1;
    buttons.forEach(button => button.addEventListener('click', () => {
      const delta = Number(button.dataset.change) * step;
      const n = read(input, 0, 999) || 0;
      input.value = edit(Math.max(0, Math.min(999, Math.round((n + delta) * 100) / 100)));
      calculate();
    }));
    input.addEventListener('blur', () => {
      // Empty counts already calculate as zero. Keep any active pointer capture.
      if (!input.value.trim()) input.value = current.values[input.id] = '0';
    });
    return {input, buttons, hint:row.querySelector('small')};
  });

  function updateMode() {
    const bySides = current.bySides;
    find('#by-area').setAttribute('aria-pressed', String(!bySides));
    find('#by-sides').setAttribute('aria-pressed', String(bySides));
    find('#area').parentElement.hidden = bySides;
    find('#length').parentElement.hidden = find('#width').parentElement.hidden = !bySides;
    find('#ceiling-rate').hidden = bySides;
  }

  function select(room) {
    current = room;
    rooms.forEach(item => item.button.setAttribute('aria-pressed', String(item === room)));
    find('#rooms').hidden = find('#remove-room').hidden = rooms.length === 1;
    inputs.forEach(input => input.value = current.values[input.id]);
    updateMode();
    calculate();
  }

  function addRoom() {
    const button = document.createElement('button');
    const room = {
      positions:{},
      bySides:current?.bySides ?? false,
      values:{area:rooms.length ? '' : '20', length:'', width:'', spots:'0', pendants:'0', strips:'0'},
      button
    };
    rooms.push(room);
    find('#rooms').append(button);
    button.addEventListener('click', () => select(room));
    select(room);
    if (rooms.length > 1) find(room.bySides ? '#length' : '#area').focus();
  }

  find('#remove-room').addEventListener('click', () => {
    const index = rooms.indexOf(current);
    if (rooms.length < 2) return;
    current.button.remove();
    rooms.splice(index, 1);
    select(rooms[index] || rooms[index-1]);
    find(current.bySides ? '#length' : '#area').focus();
  });

  const board = find('.plan-board');
  const fixtures = find('.fixtures');
  const reset = find('#reset-plan');
  let drag;
  const bound = (n, margin) => Math.max(margin, Math.min(1-margin,n));

  function place(button, x, y, save = true) {
    const margin = button.classList.contains('pendant') ? 14 : 8;
    const point = {
      x:bound(x, Math.min(.45,margin/fixtures.clientWidth)),
      y:bound(y, Math.min(.45,margin/fixtures.clientHeight))
    };
    button.style.left = point.x*100 + '%';
    button.style.top = point.y*100 + '%';
    if (save) {
      current.positions[button.dataset.key] = point;
      reset.disabled = false;
    }
  }

  function renderFixtures(spots, pendants, strips, w, h) {
    drag = null;
    fixtures.replaceChildren();
    fixtures.style.width = w/9 + '%';
    fixtures.style.height = h/6 + '%';
    const keys = new Set();
    function add(kind, index, x, y) {
      const button = document.createElement('button');
      const key = kind + index;
      keys.add(key);
      button.className = kind;
      button.dataset.key = key;
      button.setAttribute('aria-label', (kind === 'spot' ? 'Светильник ' : 'Люстра ') + (index+1));
      button.setAttribute('aria-describedby','plan-help');
      fixtures.append(button);
      const point = current.positions[key] || {x,y};
      place(button,point.x,point.y,false);
    }
    const top = Math.ceil(spots/2);
    for (let i=0;i<spots;i++) {
      const x = ((i<top ? i : i-top)+.5)/(i<top ? top : spots-top);
      const y = spots===1 && !pendants && !strips ? .5 : (i<top ? .15 : .85);
      add('spot',i,x,y);
    }
    for (let i=0;i<pendants;i++) add('pendant',i,(i+.5)/pendants,.5);
    for (const key in current.positions) if (!keys.has(key)) delete current.positions[key];
    find('.plan-tools').hidden = !keys.size;
    reset.disabled = !Object.keys(current.positions).length;
  }

  // Only the fixtures capture touch. Swiping empty space still scrolls the page.
  fixtures.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || !e.target.matches('button')) return;
    const rect = fixtures.getBoundingClientRect();
    const button = e.target;
    drag = {button,id:e.pointerId,rect,
      dx:e.clientX-rect.left-button.offsetLeft, dy:e.clientY-rect.top-button.offsetTop};
    button.setPointerCapture(e.pointerId);
    button.classList.add('moving');
  });
  fixtures.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const {button,rect,dx,dy} = drag;
    place(button,(e.clientX-rect.left-dx)/rect.width,(e.clientY-rect.top-dy)/rect.height);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    fixtures.addEventListener(event, e => {
      if (drag?.id !== e.pointerId) return;
      drag.button.classList.remove('moving');
      drag = null;
    });
  }
  fixtures.addEventListener('keydown', e => {
    const step = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const b = e.target;
    place(b,parseFloat(b.style.left)/100+step[0]*.025,parseFloat(b.style.top)/100+step[1]*.025);
  });
  reset.addEventListener('click', () => {
    current.positions = {};
    calculate();
  });

  // Indicative top view, not an installation drawing.
  function drawPlan(area, valid) {
    const canvas = find('.plan canvas');
    const caption = find('.plan figcaption');
    const ctx = canvas.getContext('2d');
    const num = id => Number(current.values[id].replace(',', '.'));
    const spots = num('spots'), pendants = num('pendants'), strips = num('strips');
    const length = current.bySides ? num('length') : Math.sqrt(area * 1.6);
    const width = current.bySides ? num('width') : area / length;
    const dense = spots + pendants > 80 || strips > 16 * Math.max(length,width);
    const message = !valid ? 'Схема появится после ввода параметров' : dense ? 'Слишком много элементов для схемы' : '';
    board.hidden = !!message;
    if (message) {
      find('.plan-tools').hidden = true;
      fixtures.replaceChildren();
    }
    caption.textContent = message || 'Комната ' + (rooms.indexOf(current)+1) + ' · ' +
      (current.bySides ? edit(length)+' × '+edit(width)+' м' : fmt(area)+' м²') + ' · Условная схема';
    if (message) return;
    canvas.setAttribute('aria-label', caption.textContent + '. Светильники: '+spots+', люстры: '+pendants+', линии: '+edit(strips)+' м');
    ctx.clearRect(0,0,900,600);
    const long = Math.max(length,width), short = Math.min(length,width);
    // Reserve a margin for dimension lines without shifting the draggable layer.
    const scale = Math.min(755/long,455/short,170);
    const w = Math.max(118,long*scale), h = Math.max(78,short*scale);
    ctx.save();
    ctx.translate(450-w/2,300-h/2);
    ctx.fillStyle='#fffdf79e';
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#356153';
    ctx.lineWidth=3;
    ctx.strokeRect(-8,-8,w+16,h+16);
    ctx.lineWidth=1.5;
    ctx.strokeRect(0,0,w,h);
    function dimension(span, size) {
      ctx.save();
      ctx.strokeStyle='#487366';
      ctx.lineWidth=1.6;
      ctx.beginPath();
      ctx.moveTo(-14,-40);
      ctx.lineTo(span+14,-40);
      for (const x of [0,span]) {
        ctx.moveTo(x,-14);
        ctx.lineTo(x,-58);
        ctx.moveTo(x-7,-33);
        ctx.lineTo(x+7,-47);
      }
      ctx.stroke();
      if (current.bySides) {
        const label = edit(size)+' м';
        ctx.font='600 29px Manrope, sans-serif';
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        const space=Math.min(span-16,ctx.measureText(label).width+23);
        ctx.fillStyle='#edf1e9';
        ctx.fillRect((span-space)/2,-62,space,42);
        ctx.fillStyle='#214c41';
        ctx.fillText(label,span/2,-39,space-6);
      }
      ctx.restore();
    }
    dimension(w,long);
    ctx.save();
    ctx.translate(0,h);
    ctx.rotate(-Math.PI/2);
    dimension(h,short);
    ctx.restore();
    // Light construction lines at the centre of each wall.
    ctx.save();
    ctx.setLineDash([10,8]);
    ctx.strokeStyle='#35615365';
    ctx.beginPath();
    ctx.moveTo(w/2,-12);
    ctx.lineTo(w/2,h+22);
    ctx.moveTo(-14,h/2);
    ctx.lineTo(w+22,h/2);
    ctx.stroke();
    ctx.restore();
    const rows = Math.ceil(strips/(long*.84));
    let remaining = strips;
    for (let i=0;i<rows;i++) {
      const size = Math.min(remaining,long*.84);
      remaining -= size;
      const y = rows===1 ? h*.28 : h*(.26+.48*i/(rows-1));
      ctx.fillStyle='#d79e45';
      ctx.fillRect(w*.08,y-5,w*size/long,10);
      ctx.fillStyle='#fff7d4';
      ctx.fillRect(w*.08,y-2,w*size/long,4);
    }
    renderFixtures(spots, pendants, strips, w, h);
    if (!spots && !pendants && !strips) {
      ctx.fillStyle='#fafaf4';
      const card = Math.min(216,w*.9);
      ctx.fillRect((w-card)/2,h/2-32,card,64);
      ctx.fillStyle='#214c41';
      ctx.font='500 40px Manrope, sans-serif';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillText(fmt(area)+' м²', w/2,h/2,card-6);
    }
    ctx.restore();
  }

  const text = document.querySelector('#estimate-text');
  const panelCopy = document.querySelector('[data-pane="estimate"] .copy-action');
  const help = document.querySelector('#copy-help');
  const status = find('#copy-status');
  const discuss = find('[data-view="estimate"]');
  const copy = find('.copy-action');
  let copiedTimer;

  function clearFeedback() {
    clearTimeout(copiedTimer);
    help.textContent = status.textContent = '';
    copy.textContent = panelCopy.textContent = 'Скопировать расчёт';
  }

  function formatEstimate(sum) {
    const lines = rooms.map(({values:v,area,bySides,total},i) => {
      const size = bySides ? edit(Number(v.length.replace(',', '.'))) + ' × ' +
        edit(Number(v.width.replace(',', '.'))) + ' м, ' : '';
      const details = [size + fmt(area) + ' м²'];
      if (+v.spots) details.push('светильники — '+Number(v.spots)+' шт.');
      if (+v.pendants) details.push('люстры — '+Number(v.pendants)+' шт.');
      const length = Number(v.strips.replace(',', '.'));
      if (length) details.push('световые линии — '+edit(length)+' м');
      return 'Комната '+(i+1)+' · '+money(total)+'\n'+details.join(', ');
    });
    return ['Здравствуйте! Подскажите, пожалуйста, сколько будет стоить монтаж по этому расчёту?', ...lines,
      'Предварительный расчёт на сайте — '+money(sum)+'. Стоимость самих светильников и люстр не включена.'].join('\n\n');
  }

  async function copyEstimate() {
    const message = text.value;
    try {
      await navigator.clipboard.writeText(message);
      if (text.value !== message) return;
      copy.textContent = panelCopy.textContent = 'Скопировано';
      status.textContent = help.textContent = 'Расчёт скопирован. Отправьте его нам в MAX или Telegram.';
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(clearFeedback,3500);
    } catch {
      // Manual selection also works in browsers without clipboard access.
      if (!text.closest('dialog').open) discuss.click();
      text.focus();
      text.select();
      text.setSelectionRange(0,text.value.length);
      help.textContent = 'Скопируйте выделенный текст вручную.';
    }
  }
  copy.addEventListener('click',copyEstimate);
  panelCopy.addEventListener('click',copyEstimate);

  function calculate() {
    const area = current.bySides
      ? read(find('#length'), 0.01, 100) * read(find('#width'), 0.01, 100)
      : read(find('#area'), 0.01, 10000);
    let total = area * rates.ceiling;
    for (const {input, buttons, hint} of lights) {
      const quantity = read(input, 0, 999);
      const rate = rates[input.id];
      const linear = input.id === 'strips';
      buttons[0].disabled = quantity === 0;
      buttons[1].disabled = quantity === 999;
      hint.textContent = Number.isNaN(quantity)
        ? (linear ? 'От 0 до 999 м' : 'Целое число от 0 до 999')
        : money(rate) + (linear ? '/м' : '/шт.');
      total += quantity * rate;
    }
    inputs.forEach(input => current.values[input.id] = input.value);
    current.area = area;
    current.total = Math.round(total);
    drawPlan(area, Number.isFinite(total));
    let square = 0, sum = 0;
    rooms.forEach((room, index) => {
      const price = Number.isFinite(room.total) ? money(room.total) : '—';
      room.button.textContent = 'Комната ' + (index + 1) + ' · ' + price;
      square += room.area;
      sum += room.total;
    });
    const invalid = rooms.findIndex(room => !Number.isFinite(room.total));
    clearFeedback();
    discuss.disabled = copy.disabled = invalid >= 0;
    text.value = invalid < 0 ? formatEstimate(sum) : '';
    const dimensions = find('#dimensions');
    find('#amount').textContent = invalid < 0 ? money(sum) : '—';
    if (invalid >= 0) {
      const missing = current.bySides ? !current.values.length || !current.values.width : !current.values.area;
      if (missing) {
        dimensions.textContent = current.bySides ? 'Укажите длину и ширину' : 'Укажите площадь комнаты';
      } else if (!Number.isFinite(area)) {
        dimensions.textContent = current.bySides ? 'Введите длину и ширину от 0,01 до 100 м.' : 'Введите площадь от 0,01 до 10 000 м².';
      } else {
        dimensions.textContent = !Number.isFinite(total) ? 'Проверьте количество светильников и длину линий.' : 'Проверьте комнату № ' + (invalid + 1) + '.';
      }
      return;
    }
    dimensions.textContent = (rooms.length > 1 ? 'Всего по квартире · ' : '') + fmt(square) + ' м²';
  }

  find('#by-sides').addEventListener('click', () => {
    current.bySides = true;
    updateMode();
    calculate();
  });
  find('#by-area').addEventListener('click', () => {
    if (current.bySides && Number.isFinite(current.area)) {
      find('#area').value = edit(Math.max(.01, Math.round(current.area * 100) / 100));
    }
    current.bySides = false;
    updateMode();
    calculate();
  });
  root.addEventListener('input', calculate);
  find('#add-room').addEventListener('click', addRoom);
  root.hidden = false;
  addRoom();
  document.querySelector('a[href="#calculator"]').hidden = false;
})();
