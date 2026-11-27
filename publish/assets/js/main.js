// AZRAUD STORE — логика страницы: «выход сверху» для текста и фото, список новых поступлений, окно вещи, шапка.
import { STORE, SECTIONS, ITEMS, formatPrice } from './items.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sectionTitle = Object.fromEntries(SECTIONS.map((section) => [section.id, section.title]));
const photoUrl = (src, small = false) => `assets/img/items/${src}${small ? '-s' : ''}.webp`;
const shortDate = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7);

/* ---------------------------------------------------------------- разбивка текста на маски */

/** Оборачивает каждое слово (или букву) в окно .m: внутри слово стоит выше окна и опускается на место. */
function splitIntoMasks(element, { by = 'words', start = 0, step = 0.045 } = {}) {
  let index = 0;
  const wrap = (text) => {
    const mask = document.createElement('span');
    mask.className = 'm';
    mask.style.setProperty('--d', `${(start + index * step).toFixed(3)}s`);
    const inner = document.createElement('span');
    inner.textContent = text;
    mask.append(inner);
    index++;
    return mask;
  };
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = by === 'letters' ? [...child.textContent.trim()] : child.textContent.split(/(\s+)/);
        const fragment = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          fragment.append(/^\s+$/.test(part) ? document.createTextNode(' ') : wrap(part));
        }
        child.replaceWith(fragment);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    }
  };
  // текст для читалок экрана остаётся прежним
  if (!element.hasAttribute('aria-label') && by === 'words') element.setAttribute('aria-label', element.textContent.trim().replace(/\s+/g, ' '));
  walk(element);
  element.querySelectorAll('.m').forEach((mask) => mask.setAttribute('aria-hidden', 'true'));
  return index;
}

/* ---------------------------------------------------------------- появление при прокрутке */

const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('is-in');
    revealObserver.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });

function prepareReveals(root = document) {
  root.querySelectorAll('[data-reveal="words"]:not([data-split])').forEach((element) => {
    element.dataset.split = '1';
    splitIntoMasks(element, { start: Number(element.dataset.delay || 0) });
  });
  root.querySelectorAll('[data-reveal="letters"]:not([data-split])').forEach((element) => {
    element.dataset.split = '1';
    splitIntoMasks(element, { by: 'letters', step: 0.07 });
  });
  root.querySelectorAll('[data-reveal]:not(.hero [data-reveal])').forEach((element) => revealObserver.observe(element));
}

/* ---------------------------------------------------------------- первый экран */

/** Подгоняет AZRAUD точно по ширине экрана (после загрузки шрифта). */
function fitWordmark() {
  const word = document.querySelector('[data-fit]');
  if (!word) return;
  const probe = word.cloneNode(true);
  Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', fontSize: '100px', width: 'auto', display: 'inline-flex', justifyContent: 'flex-start' });
  probe.querySelectorAll('.m > span').forEach((span) => { span.style.transform = 'none'; });
  word.parentElement.append(probe);
  const available = word.parentElement.clientWidth;
  const size = (available / probe.getBoundingClientRect().width) * 100 * 0.985;
  probe.remove();
  word.style.setProperty('--fit', `${size.toFixed(2)}px`);
  const foot = document.querySelector('.foot__word');
  if (foot) foot.style.fontSize = `${size.toFixed(2)}px`;
}

function playHero() {
  const hero = document.querySelector('.hero');
  hero.querySelectorAll('.hero__letters .m').forEach((mask, index) => mask.style.setProperty('--d', `${(0.12 + index * 0.085).toFixed(3)}s`));
  hero.querySelector('.hero__store .m').style.setProperty('--d', '0.85s');
  const timeline = [
    ['.hero__top .label', 0.35],
    ['.hero__lead', 0.75],
    ['.facts dt', 0.95],
    ['.facts dd', 1.0],
  ];
  for (const [selector, start] of timeline) {
    hero.querySelectorAll(selector).forEach((element, order) => {
      element.querySelectorAll('.m').forEach((mask, index) => mask.style.setProperty('--d', `${(start + order * 0.12 + index * 0.03).toFixed(3)}s`));
    });
  }
  hero.querySelector('.hero__photo--a').style.setProperty('--d', '0.55s');
  hero.querySelector('.hero__photo--b').style.setProperty('--d', '0.8s');
  requestAnimationFrame(() => {
    hero.querySelector('.hero__word').classList.add('is-in');
    hero.querySelectorAll('[data-reveal]').forEach((element) => element.classList.add('is-in'));
  });
}

/* ---------------------------------------------------------------- новое поступление */

function renderIndex() {
  const list = document.querySelector('[data-index]');
  const sorted = [...ITEMS].sort((a, b) => b.postDate.localeCompare(a.postDate));
  list.innerHTML = sorted.map((item, index) => {
    const photo = item.photos[0];
    return `<li>
      <a href="#item/${item.id}" data-item="${item.id}">
        <img class="index__thumb" src="${photoUrl(photo.src, true)}" alt="" width="64" height="85" loading="lazy">
        <span class="index__num">${String(index + 1).padStart(2, '0')}</span>
        <span class="index__name" data-reveal="words">${item.title}</span>
        <span class="index__section">${sectionTitle[item.section]} · ${item.colors.length} ${plural(item.colors.length, 'цвет', 'цвета', 'цветов')}</span>
        <span class="index__price">${formatPrice(item.price)}</span>
        <span class="index__date">${shortDate(item.postDate)}</span>
      </a>
    </li>`;
  }).join('');
  list.querySelectorAll('.index__name').forEach((name) => { name.dataset.split = '1'; splitIntoMasks(name, { step: 0.04 }); });
  // строки списка выходят сверху по очереди
  const rows = [...list.querySelectorAll('li')];
  const rowObserver = new IntersectionObserver((entries) => {
    // задержка считается внутри одной пачки: строки, появившиеся вместе, идут друг за другом
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const row = entry.target;
      row.querySelectorAll('.m').forEach((mask, index) => mask.style.setProperty('--d', `${(order * 0.08 + index * 0.04).toFixed(3)}s`));
      row.classList.add('is-in');
      rowObserver.unobserve(row);
      order++;
    }
  }, { threshold: 0.2 });
  rows.forEach((row) => rowObserver.observe(row));
  setupFloat(list);
}

function plural(count, one, few, many) {
  const mod10 = count % 10, mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** На ПК за курсором над списком плывёт фото вещи. */
function setupFloat(list) {
  const float = document.querySelector('[data-float]');
  const image = float.querySelector('img');
  if (!matchMedia('(hover: hover) and (min-width: 761px)').matches) return;
  let targetX = 0, targetY = 0, x = 0, y = 0, running = false;
  const tick = () => {
    x += (targetX - x) * (reduceMotion ? 1 : 0.16);
    y += (targetY - y) * (reduceMotion ? 1 : 0.16);
    float.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (Math.abs(targetX - x) > 0.3 || Math.abs(targetY - y) > 0.3) requestAnimationFrame(tick); else running = false;
  };
  list.addEventListener('pointermove', (event) => {
    targetX = event.clientX + 28;
    targetY = event.clientY - 160;
    if (targetX + 260 > innerWidth) targetX = event.clientX - 268;
    if (!running) { running = true; requestAnimationFrame(tick); }
  });
  list.addEventListener('pointerover', (event) => {
    const link = event.target.closest('[data-item]');
    if (!link) return;
    const item = ITEMS.find((entry) => entry.id === link.dataset.item);
    const photo = item.photos[0];
    image.src = photoUrl(photo.src, true);
    float.classList.add('is-on');
    list.querySelectorAll('li').forEach((row) => row.classList.toggle('is-dim', row !== link.parentElement));
  });
  list.addEventListener('pointerleave', () => {
    float.classList.remove('is-on');
    list.querySelectorAll('li').forEach((row) => row.classList.remove('is-dim'));
  });
}

/* ---------------------------------------------------------------- каталог */

// оттенки для точек-цветов на карточках (по названиям цветов из items.js)
const SWATCH = {
  'Чёрная': '#151515', 'Чёрное': '#151515', 'Чёрные': '#151515', 'Молочная': '#efeadf', 'Тёмно-синее': '#1d2740', 'Тёмно-синяя': '#1d2740',
  'Бордовое': '#6e1f2a', 'Серое': '#a9a9a6', 'Серая': '#a9a9a6', 'Серый меланж': '#a9a9a6', 'Графит': '#4a4a4c',
  'Светло-серая с лавандой': '#cfccd6', 'Бежевая': '#d6d0c4', 'Коричневая': '#6a5038', 'Винтажные светлые': '#a9b6b8',
  'Тёмные raw': '#26324a', 'Чёрные с застёжками': '#1c1c1e', 'Светлые': '#b5c4cc', 'Голубые': '#6f8aa6',
};

function cardHtml(item) {
  const [first, second] = item.photos;
  // второе фото проявляется при наведении — для читалок экрана оно лишнее
  const image = (photo) => `<img src="${photoUrl(photo.src, true)}" alt="${photo === second ? '' : photo.alt}" width="600" height="800" loading="lazy">`;
  const dots = item.colors.map((color) => `<i style="--c:${SWATCH[color] || '#ccc'}" title="${color}"></i>`).join('');
  return `<li class="card" data-section="${item.section}">
    <a href="#item/${item.id}" data-item="${item.id}">
      <div class="card__media">${image(first)}${second ? image(second) : ''}</div>
      <div class="card__row"><span class="card__title">${item.title}</span><span class="card__price">${formatPrice(item.price)}</span></div>
      <p class="card__meta"><span class="card__dots" aria-hidden="true">${dots}</span>${item.colors.length} ${plural(item.colors.length, 'цвет', 'цвета', 'цветов')} · ${item.sizes[0]}–${item.sizes[item.sizes.length - 1]}</p>
    </a>
  </li>`;
}

const cardObserver = new IntersectionObserver((entries) => {
  let order = 0;
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.style.setProperty('--d', `${(order++ * 0.08).toFixed(2)}s`);
    entry.target.classList.add('is-in');
    cardObserver.unobserve(entry.target);
  }
}, { threshold: 0.15 });

function renderCatalog(sectionId = 'all') {
  const grid = document.querySelector('[data-grid]');
  const items = sectionId === 'all' ? ITEMS : ITEMS.filter((item) => item.section === sectionId);
  grid.innerHTML = items.map(cardHtml).join('');
  grid.querySelectorAll('.card').forEach((card) => cardObserver.observe(card));
}

function setupFilters() {
  const box = document.querySelector('[data-filters]');
  const options = [{ id: 'all', title: 'Все' }, ...SECTIONS];
  box.innerHTML = options.map((option) => {
    const count = option.id === 'all' ? ITEMS.length : ITEMS.filter((item) => item.section === option.id).length;
    return `<button type="button" data-filter="${option.id}" aria-pressed="${option.id === 'all'}">${option.title}<sup>${count}</sup></button>`;
  }).join('');
  box.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    box.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    renderCatalog(button.dataset.filter);
  });
  renderCatalog();
}

/* ---------------------------------------------------------------- собери образ */

function setupLook() {
  const pools = { top: ITEMS.filter((item) => item.layer === 'top'), bottom: ITEMS.filter((item) => item.layer === 'bottom') };
  const state = { top: pools.top.findIndex((item) => item.id === 'olimpiyka'), bottom: 0 };
  if (state.top < 0) state.top = 0;
  const sum = document.querySelector('[data-look-sum]');
  const order = document.querySelector('[data-look-order]');

  const show = (slotName, animate) => {
    const slot = document.querySelector(`[data-slot="${slotName}"]`);
    const item = pools[slotName][state[slotName]];
    const image = slot.querySelector('[data-slot-img]');
    const apply = () => {
      image.src = photoUrl(item.photos[0].src);
      image.alt = item.photos[0].alt;
      slot.querySelector('[data-slot-name]').textContent = item.title;
      slot.querySelector('[data-slot-price]').textContent = formatPrice(item.price);
    };
    if (!animate || reduceMotion) { apply(); return; }
    // старое фото уходит вниз, новое приходит сверху
    image.classList.add('is-leaving');
    setTimeout(() => {
      apply();
      image.classList.remove('is-leaving');
      image.classList.add('is-entering');
      requestAnimationFrame(() => requestAnimationFrame(() => image.classList.remove('is-entering')));
    }, 280);
  };
  const updateTotal = () => {
    const top = pools.top[state.top], bottom = pools.bottom[state.bottom];
    sum.textContent = formatPrice(top.price + bottom.price);
    const text = `Здравствуйте! Хочу заказать образ с сайта: ${top.title} + ${bottom.title}. Подскажите по размерам и наличию.`;
    order.href = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
  };
  document.querySelectorAll('[data-slot]').forEach((slot) => {
    slot.addEventListener('click', (event) => {
      const arrow = event.target.closest('[data-step]');
      if (!arrow) return;
      const name = slot.dataset.slot;
      state[name] = (state[name] + Number(arrow.dataset.step) + pools[name].length) % pools[name].length;
      show(name, true);
      updateTotal();
    });
  });
  document.querySelector('[data-shuffle]').addEventListener('click', () => {
    for (const name of ['top', 'bottom']) {
      let next = state[name];
      while (pools[name].length > 1 && next === state[name]) next = Math.floor(Math.random() * pools[name].length);
      state[name] = next;
      show(name, true);
    }
    updateTotal();
  });
  show('top'); show('bottom'); updateTotal();
}

/* ---------------------------------------------------------------- окно вещи */

const sheet = document.querySelector('[data-sheet]');
const panel = sheet.querySelector('.sheet__panel');
let lastFocus = null;
let current = null;
const choice = { color: null, size: null };

function orderLink(item) {
  const parts = [`Здравствуйте! Хочу заказать: ${item.title}`];
  if (choice.color) parts.push(`цвет — ${choice.color}`);
  if (choice.size) parts.push(`размер — ${choice.size}`);
  return `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(parts.join(', ') + '. Есть в наличии?')}`;
}

function renderChoices(container, values, key) {
  container.innerHTML = values.map((value) => `<button type="button" aria-pressed="${choice[key] === value}">${value}</button>`).join('');
  container.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    choice[key] = choice[key] === button.textContent ? null : button.textContent;
    container.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other.textContent === choice[key])));
    sheet.querySelector('[data-order]').href = orderLink(current);
  };
}

function openItem(id, { fromHash = false } = {}) {
  const item = ITEMS.find((entry) => entry.id === id);
  if (!item) return;
  current = item;
  choice.color = item.colors.length === 1 ? item.colors[0] : null;
  choice.size = null;
  sheet.querySelector('[data-gallery]').innerHTML = item.photos.map((photo, index) =>
    `<img src="${photoUrl(photo.src)}" alt="${photo.alt}" width="1200" height="1600" ${index ? 'loading="lazy"' : ''}>`).join('');
  sheet.querySelector('[data-sheet-section]').textContent = sectionTitle[item.section];
  // название вещи тоже выходит сверху, по словам
  const title = sheet.querySelector('[data-sheet-title]');
  title.classList.remove('is-in');
  title.removeAttribute('aria-label');
  title.textContent = item.title;
  splitIntoMasks(title, { start: sheet.hidden ? 0.35 : 0.05, step: 0.06 });
  requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add('is-in')));
  sheet.querySelector('[data-sheet-price]').textContent = formatPrice(item.price);
  sheet.querySelector('[data-sheet-about]').textContent = item.about;
  sheet.querySelector('[data-sheet-season]').textContent = item.season;
  sheet.querySelector('[data-sheet-date]').textContent = `из поста от ${shortDate(item.postDate)}.${item.postDate.slice(0, 4)} — уточняйте в WhatsApp`;
  sheet.querySelector('[data-size-note]').textContent = item.sizeNote ? `· ${item.sizeNote}` : '';
  renderChoices(sheet.querySelector('[data-colors]'), item.colors, 'color');
  renderChoices(sheet.querySelector('[data-sizes]'), item.sizes, 'size');
  sheet.querySelector('[data-order]').href = orderLink(item);
  sheet.querySelector('[data-post]').href = item.post;
  sheet.querySelector('.sheet__gallery').scrollTo(0, 0);
  sheet.querySelector('.sheet__info').scrollTo(0, 0);

  if (sheet.hidden) {
    lastFocus = document.activeElement;
    sheet.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('is-open')));
    panel.focus({ preventScroll: true });
  }
  if (!fromHash) history.pushState(null, '', `#item/${id}`);
}

function closeItem({ fromHash = false } = {}) {
  if (sheet.hidden) return;
  sheet.classList.remove('is-open');
  document.documentElement.style.overflow = '';
  const done = () => { sheet.hidden = true; };
  if (reduceMotion) done(); else setTimeout(done, 650);
  if (!fromHash && location.hash.startsWith('#item/')) history.pushState(null, '', location.pathname + location.search);
  lastFocus?.focus?.({ preventScroll: true });
}

sheet.addEventListener('click', (event) => { if (event.target.closest('[data-close]')) closeItem(); });
document.addEventListener('keydown', (event) => {
  if (sheet.hidden) return;
  if (event.key === 'Escape') { closeItem(); return; }
  if (event.key !== 'Tab') return;
  // ловушка фокуса внутри окна
  const focusable = [...panel.querySelectorAll('a[href], button:not([disabled])')].filter((element) => element.offsetParent !== null);
  const first = focusable[0], last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
document.addEventListener('click', (event) => {
  const link = event.target.closest('[data-item]');
  if (!link) return;
  event.preventDefault();
  openItem(link.dataset.item);
});
function syncHash() {
  const match = location.hash.match(/^#item\/([\w-]+)$/);
  if (match) openItem(match[1], { fromHash: true }); else closeItem({ fromHash: true });
}
addEventListener('popstate', syncHash);
addEventListener('hashchange', syncHash);

/* ---------------------------------------------------------------- шапка */

function setupBar() {
  const bar = document.querySelector('[data-bar]');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    bar.classList.toggle('is-scrolled', y > 8);
    bar.classList.toggle('is-hidden', y > 400 && y > lastY && sheet.hidden);
    lastY = y;
  }, { passive: true });
}

/* ---------------------------------------------------------------- запуск */

document.querySelectorAll('[data-wa]').forEach((link) => {
  link.href = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent('Здравствуйте! Пишу с сайта AZRAUD STORE.')}`;
});
prepareReveals();
renderIndex();
setupFilters();
setupLook();
setupBar();

const fontsReady = Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1200))]);
fontsReady.then(() => {
  fitWordmark();
  document.body.classList.remove('is-loading');
  playHero();
  syncHash();
  // ссылка на раздел (#catalog): после загрузки шрифтов и отрисовки списков высота страницы другая — докручиваем заново
  const section = /^#[a-z]+$/.test(location.hash) && document.querySelector(location.hash);
  if (section) section.scrollIntoView({ behavior: 'instant' });
});
let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(fitWordmark, 120); });
