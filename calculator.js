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
      if (!input.value.trim()) input.value = '0';
      calculate();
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
  addRoom();
  root.hidden = false;
  document.querySelector('a[href="#calculator"]').hidden = false;
})();
