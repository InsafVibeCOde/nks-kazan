// Временные цены в рублях. Заменить после согласования с Фанисом.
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
    const message = !valid ? 'Проверьте параметры комнаты' : dense ? 'Слишком много элементов для схемы' : '';
    board.hidden = !!message;
    if (message) find('.plan-tools').hidden = true;
    caption.textContent = message || 'Комната ' + (rooms.indexOf(current)+1) + ' · ' +
      (current.bySides ? edit(length)+' × '+edit(width)+' м' : fmt(area)+' м²') + ' · Условная схема';
    if (message) return;
    canvas.setAttribute('aria-label', caption.textContent + '. Светильники: '+spots+', люстры: '+pendants+', линии: '+edit(strips)+' м');
    ctx.clearRect(0,0,900,600);
    const long = Math.max(length,width), short = Math.min(length,width);
    const scale = Math.min(835/long,530/short,170);
    const w = Math.max(118,long*scale), h = Math.max(78,short*scale);
    ctx.save();
    ctx.translate(450-w/2,300-h/2);
    ctx.fillStyle='#f9f8f4';
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#827665';
    ctx.lineWidth=3;
    ctx.strokeRect(-7,-7,w+14,h+14);
    ctx.lineWidth=1.6;
    ctx.strokeRect(0,0,w,h);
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
      ctx.fillStyle='#6b5e4c';
      ctx.font='500 40px Manrope, sans-serif';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillText(fmt(area)+' м²', w/2,h/2,w*.8);
    }
    ctx.restore();
  }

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
    const dimensions = find('#dimensions');
    find('#amount').textContent = invalid < 0 ? money(sum) : '—';
    if (invalid >= 0) {
      if (!Number.isFinite(area)) {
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
