// AZRAUD STORE — логика страницы: «выход сверху» для текста и фото, лента новых поступлений, каталог,
// «Собери образ» (барабаны), окно вещи, шапка. Сильное движение — в motion.js (GSAP), физика подвала — в pile.js.
import { STORE, SECTIONS, ITEMS, formatPrice } from './items.js';
import * as motion from './motion.js';
import { createPile } from './pile.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// сильное движение — только если GSAP загрузился и в системе не выбрано «уменьшить движение»
const motionOn = !reduceMotion && Boolean(window.gsap && window.ScrollTrigger && window.Flip);
if (motionOn) document.documentElement.classList.add('motion');

const sectionTitle = Object.fromEntries(SECTIONS.map((section) => [section.id, section.title]));
const photoUrl = (src, small = false) => `assets/img/items/${src}${small ? '-s' : ''}.webp`;
const shortDate = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7);

/* ---------------------------------------------------------------- разбивка текста на маски */

/** Оборачивает каждое слово (letters — букву, chars — букву внутри неразрывного слова) в окно .m:
 *  внутри стоит выше окна и опускается на место. */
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
        const fragment = document.createDocumentFragment();
        if (by === 'letters') {
          for (const char of child.textContent.trim()) fragment.append(wrap(char));
        } else {
          // делим по обычным пробелам; неразрывный (&nbsp;, «150 с») остаётся внутри слова — пара не рвётся по строкам
          for (const part of child.textContent.split(/([^\S ]+)/)) {
            if (!part) continue;
            if (/^[^\S ]+$/.test(part)) { fragment.append(document.createTextNode(' ')); continue; }
            if (by === 'chars') {
              const word = document.createElement('span');
              word.className = 'w';
              for (const char of part) word.append(wrap(char));
              fragment.append(word);
            } else {
              fragment.append(wrap(part));
            }
          }
        }
        child.replaceWith(fragment);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    }
  };
  // текст для читалок экрана остаётся прежним
  if (!element.hasAttribute('aria-label') && by !== 'letters') element.setAttribute('aria-label', element.textContent.trim().replace(/\s+/g, ' '));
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
  // заголовки (chars): буквы начинают падать, когда чёрная шторка дошла до середины
  const modes = { words: { step: 0.045, start: 0 }, letters: { by: 'letters', step: 0.07, start: 0 }, chars: { by: 'chars', step: 0.035, start: 0.42 } };
  for (const [mode, options] of Object.entries(modes)) {
    root.querySelectorAll(`[data-reveal="${mode}"]:not([data-split])`).forEach((element) => {
      element.dataset.split = '1';
      splitIntoMasks(element, { ...options, start: Number(element.dataset.delay ?? options.start) });
    });
  }
  // первый экран запускается заставкой, вступление ленты — самой лентой (при включённом движении)
  const skip = motionOn ? '.hero [data-reveal], .drop__intro [data-reveal]' : '.hero [data-reveal]';
  root.querySelectorAll('[data-reveal]').forEach((element) => { if (!element.matches(skip)) revealObserver.observe(element); });
}

/* ---------------------------------------------------------------- первый экран */

/** Ширина слова AZRAUD в шрифте элемента при размере 100 px (после загрузки шрифта). */
function wordRatio(host) {
  const probe = document.createElement('span');
  probe.textContent = 'AZRAUD';
  Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', fontSize: '100px', left: '0', top: '0' });
  host.append(probe);
  const ratio = probe.getBoundingClientRect().width / 100;
  probe.remove();
  return ratio;
}

/** Раскладка первого экрана: огромное AZRAUD / STORE во всю ширину; на ПК (≥901) ещё и по высоте — чтобы бейдж,
 *  заголовок, подводка и цифры поместились в один кадр. Фигура заходит головой на строку STORE (--fig-top),
 *  текст слева и пилюли справа не залезают на неё (--fig-half). */
function layoutHero() {
  const hero = document.querySelector('.hero');
  const name = hero?.querySelector('[data-name]');
  if (!name) return;
  const stage = hero.querySelector('.hero__stage');
  const copy = hero.querySelector('.hero__copy');
  const photo = hero.querySelector('.hero-photo');
  const figure = hero.querySelector('.hero-photo__fig');
  const desktop = matchMedia('(min-width: 901px)').matches;
  // тихая подсказка «Новое и каталог ↓»: на ПК — в нижней строке за фактами, на телефоне — сразу под пилюлями героя,
  // иначе она ниже первого экрана (спецификация 005 допускает оба места). Переносим сам элемент — ссылка одна
  const more = hero.querySelector('.hero-more');
  const actions = hero.querySelector('.hero-actions');
  const foot = hero.querySelector('.hero__foot');
  if (more && desktop && more.parentElement !== foot) foot.append(more);
  if (more && !desktop && more.previousElementSibling !== actions) actions.after(more);
  const ratio = wordRatio(name);
  const stageStyle = getComputedStyle(stage);
  const innerWidth = stage.clientWidth - parseFloat(stageStyle.paddingLeft) - parseFloat(stageStyle.paddingRight);
  let size = (innerWidth / ratio) * 0.985;

  const apply = (value) => {
    hero.style.setProperty('--name-fs', `${value.toFixed(2)}px`);
    name.style.width = `${(value * ratio).toFixed(1)}px`;
  };
  apply(size);

  if (desktop) {
    const placeFigure = () => {
      const firstLine = name.firstElementChild;
      // голова фигуры — на уровне нижней четверти строки AZRAUD, лицо целиком на строке STORE
      hero.style.setProperty('--fig-top', `${(name.offsetTop + firstLine.offsetHeight * 0.74).toFixed(1)}px`);
      hero.style.setProperty('--fig-half', `${(figure.offsetWidth / 2).toFixed(1)}px`);
    };
    placeFigure();
    // по высоте: название + текст снизу + отступ до цифр должны влезть в сцену; две итерации — фигура и текст влияют друг на друга
    for (let pass = 0; pass < 2; pass++) {
      const stageHeight = stage.clientHeight - parseFloat(stageStyle.paddingTop) - parseFloat(stageStyle.paddingBottom);
      const lineFactor = name.offsetHeight / size;
      const free = stageHeight - Math.max(copy.offsetHeight, actions.offsetHeight) - 12;
      const fitByHeight = free / lineFactor;
      if (fitByHeight < size) { size = Math.max(48, fitByHeight); apply(size); }
      placeFigure();
    }
  } else {
    hero.style.removeProperty('--fig-top');
    hero.style.removeProperty('--fig-half');
    // телефон: «остаток» первого экрана — всё от верха страницы до низа подсказки «Новое и каталог ↓» (она под пилюлями),
    // кроме самой фигуры, плюс 4 px воздуха (у ссылки высотой 48 px и так есть поле под текстом).
    // CSS отдаёт фигуре 100svh минус остаток, и пилюли с подсказкой видны сразу. Меряем по раскладке (offsetTop),
    // без transform появления; от высоты фигуры остаток не зависит, поэтому хватает одного прохода
    const last = more && more.previousElementSibling === actions ? more : actions;
    let lastTop = 0;
    for (let node = last; node; node = node.offsetParent) lastTop += node.offsetTop;
    const rest = lastTop + last.offsetHeight - photo.offsetHeight + (last === more ? 4 : 14);
    hero.style.setProperty('--hero-rest', `${Math.round(rest)}px`);
  }
  // слово в подвале (без физики) — тоже во всю ширину
  const pileWord = document.querySelector('[data-pile-static]');
  if (pileWord) {
    const pileRatio = wordRatio(pileWord);
    pileWord.style.fontSize = `${((pileWord.clientWidth || innerWidth) / pileRatio * 0.98).toFixed(2)}px`;
  }
}

/* ---------------------------------------------------------------- открыто ли сейчас (время Бишкека, UTC+6) */
// Магазин работает каждый день 11:00–20:00. Статус у часов в нижней строке первого экрана (перенесён с визитки);
// пересчитывается раз в минуту — страницу могут держать открытой долго.

function setupStatus() {
  const box = document.querySelector('[data-status]');
  const text = box?.querySelector('[data-status-text]');
  if (!box || !text) return;
  const update = () => {
    const now = new Date();
    const minutes = ((now.getUTCHours() + 6) % 24) * 60 + now.getUTCMinutes();
    const open = minutes >= 11 * 60 && minutes < 20 * 60;
    text.textContent = open ? 'Сейчас открыто' : minutes < 11 * 60 ? 'Откроемся в 11:00' : 'Откроемся завтра в 11:00';
    box.classList.toggle('is-closed', !open);
    box.hidden = false;
  };
  update();
  setInterval(update, 60 * 1000);
}

/* ---------------------------------------------------------------- новое поступление: лента */

function plural(count, one, few, many) {
  const mod10 = count % 10, mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function renderDrop() {
  const list = document.querySelector('[data-drop-list]');
  const sorted = [...ITEMS].sort((a, b) => b.postDate.localeCompare(a.postDate));
  list.innerHTML = sorted.map((item, index) => {
    const photo = item.photos[0];
    return `<li class="drop__item">
      <a href="#item/${item.id}" data-item="${item.id}">
        <div class="drop__media">
          <span class="drop__num">${String(index + 1).padStart(2, '0')}</span>
          <img src="${photoUrl(photo.src, true)}" alt="${photo.alt}" width="600" height="800" decoding="async">
        </div>
        <div class="drop__row"><span class="drop__name" data-name>${item.title}</span><span class="drop__price">${formatPrice(item.price)}</span></div>
        <p class="drop__meta">${sectionTitle[item.section]}&nbsp;· ${item.colors.length}&nbsp;${plural(item.colors.length, 'цвет', 'цвета', 'цветов')}&nbsp;· <span class="drop__date">пост ${shortDate(item.postDate)}</span></p>
      </a>
    </li>`;
  }).join('');
  list.querySelectorAll('[data-name]').forEach((name) => splitIntoMasks(name, { step: 0.05, start: 0.1 }));
  // без GSAP лента — обычная горизонтальная прокрутка, всё сразу на месте
  if (!motionOn) list.querySelectorAll('.drop__item').forEach((item) => item.classList.add('is-in'));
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
  // «·» — в конце «4 цвета» через неразрывный пробел: при переносе строка начинается с размеров, а не с точки
  // (так же в подписи ленты «Новое»)
  return `<li class="card" data-section="${item.section}">
    <a href="#item/${item.id}" data-item="${item.id}">
      <div class="card__media">${image(first)}${second ? image(second) : ''}</div>
      <div class="card__row"><span class="card__title">${item.title}</span><span class="card__price">${formatPrice(item.price)}</span></div>
      <p class="card__meta"><span class="card__dots" aria-hidden="true">${dots}</span>${item.colors.length}&nbsp;${plural(item.colors.length, 'цвет', 'цвета', 'цветов')}&nbsp;· <span class="card__sizes">${item.sizes[0]}–${item.sizes[item.sizes.length - 1]}</span></p>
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

function setupCatalog() {
  const grid = document.querySelector('[data-grid]');
  grid.innerHTML = ITEMS.map(cardHtml).join('');
  const cards = [...grid.querySelectorAll('.card')];
  if (!motionOn) cards.forEach((card) => cardObserver.observe(card));

  const box = document.querySelector('[data-filters]');
  const options = [{ id: 'all', title: 'Все' }, ...SECTIONS];
  box.innerHTML = options.map((option) => {
    const count = option.id === 'all' ? ITEMS.length : ITEMS.filter((item) => item.section === option.id).length;
    return `<button type="button" data-filter="${option.id}" aria-pressed="${option.id === 'all'}">${option.title}<span class="filters__count">${count}</span></button>`;
  }).join('');
  box.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    box.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    const apply = () => cards.forEach((card) => {
      const show = button.dataset.filter === 'all' || card.dataset.section === button.dataset.filter;
      card.classList.toggle('is-hidden', !show);
      if (show && !motionOn) card.classList.add('is-in');
    });
    if (motionOn) motion.flipFilter(cards, apply); else apply();
  });
  return { grid, cards };
}

/* ---------------------------------------------------------------- собери образ: барабаны */

const COPIES = 3;   // лента барабана — три копии вещей подряд, чтобы было куда крутить

function setupLook() {
  const pools = { top: ITEMS.filter((item) => item.layer === 'top'), bottom: ITEMS.filter((item) => item.layer === 'bottom') };
  const sum = document.querySelector('[data-look-sum]');
  const order = document.querySelector('[data-look-order]');
  const spinButton = document.querySelector('[data-spin]');
  const reels = {};
  let shownSum = 0;

  for (const name of ['top', 'bottom']) {
    const slot = document.querySelector(`[data-slot="${name}"]`);
    const strip = slot.querySelector('[data-strip]');
    const pool = pools[name];
    strip.innerHTML = Array.from({ length: COPIES }, () => pool.map((item) =>
      `<img src="${photoUrl(item.photos[0].src, true)}" alt="" width="600" height="800" decoding="async">`).join('')).join('');
    const start = name === 'top' ? Math.max(0, pool.findIndex((item) => item.id === 'olimpiyka')) : 0;
    // позиция — номер кадра на всей ленте; держим её во второй копии, чтобы стрелки работали в обе стороны
    reels[name] = { slot, strip, pool, position: pool.length + start };
  }

  const current = (name) => reels[name].pool[reels[name].position % reels[name].pool.length];
  const offset = (reel, position) => -(position / (reel.pool.length * COPIES)) * 100;

  function place(name, position, { duration = 0.6, ease = 'power3.out' } = {}) {
    const reel = reels[name];
    reel.position = position;
    const target = offset(reel, position);
    return new Promise((resolve) => {
      if (motionOn) {
        window.gsap.to(reel.strip, { yPercent: target, duration, ease, overwrite: true, onComplete: resolve });
      } else {
        reel.strip.style.transform = `translateY(${target}%)`;
        setTimeout(resolve, reduceMotion ? 0 : 600);
      }
    }).then(() => {
      // тихо переносим на ту же вещь во второй копии — снаружи ничего не меняется
      const normalized = reel.pool.length + (reel.position % reel.pool.length);
      if (normalized !== reel.position) {
        reel.position = normalized;
        if (motionOn) window.gsap.set(reel.strip, { yPercent: offset(reel, normalized) });
        else { reel.strip.style.transition = 'none'; reel.strip.style.transform = `translateY(${offset(reel, normalized)}%)`; reel.strip.offsetHeight; reel.strip.style.transition = ''; }
      }
    });
  }

  function updateLabels() {
    for (const name of ['top', 'bottom']) {
      const item = current(name);
      reels[name].slot.querySelector('[data-slot-name]').textContent = item.title;
      reels[name].slot.querySelector('[data-slot-price]').textContent = formatPrice(item.price);
    }
    const top = current('top'), bottom = current('bottom');
    const total = top.price + bottom.price;
    if (motionOn && shownSum) {
      const counter = { value: shownSum };
      window.gsap.to(counter, { value: total, duration: 0.8, ease: 'power2.out', onUpdate: () => { sum.textContent = formatPrice(Math.round(counter.value)); } });
    } else {
      sum.textContent = formatPrice(total);
    }
    shownSum = total;
    const text = `Здравствуйте! Хочу заказать образ с сайта: ${top.title} + ${bottom.title}. Подскажите по размерам и наличию.`;
    order.href = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
  }

  document.querySelectorAll('[data-slot]').forEach((slot) => {
    slot.addEventListener('click', (event) => {
      const arrow = event.target.closest('[data-step]');
      if (!arrow) return;
      const name = slot.dataset.slot;
      place(name, reels[name].position + Number(arrow.dataset.step));
      updateLabels();
    });
  });

  // «Крутить»: барабаны проходят полный круг и встают на случайную вещь, низ — чуть позже верха
  spinButton.addEventListener('click', async () => {
    if (spinButton.getAttribute('aria-busy') === 'true') return;
    spinButton.setAttribute('aria-busy', 'true');
    if (motionOn) window.gsap.fromTo(spinButton.querySelector('.spin__ring'), { rotation: 0 }, { rotation: 720, duration: 2.2, ease: 'power4.out' });
    const spins = ['top', 'bottom'].map((name, index) => {
      const reel = reels[name];
      const length = reel.pool.length;
      const now = reel.position % length;
      let next = now;
      while (length > 1 && next === now) next = Math.floor(Math.random() * length);
      // от первой копии через всю вторую — к выбранной вещи в третьей
      const from = now;
      if (motionOn) window.gsap.set(reel.strip, { yPercent: offset(reel, from) });
      reel.position = from;
      return place(name, length * 2 + next, { duration: 1.6 + index * 0.5, ease: 'power4.out' });
    });
    // подписи и сумма меняются, когда встал второй барабан
    await Promise.all(spins);
    updateLabels();
    spinButton.removeAttribute('aria-busy');
  });

  for (const name of ['top', 'bottom']) {
    const reel = reels[name];
    if (motionOn) window.gsap.set(reel.strip, { yPercent: offset(reel, reel.position) });
    else reel.strip.style.transform = `translateY(${offset(reel, reel.position)}%)`;
  }
  updateLabels();
}

/* ---------------------------------------------------------------- окно вещи */

const sheet = document.querySelector('[data-sheet]');
const panel = sheet.querySelector('.sheet__panel');
let lastFocus = null;
let currentItem = null;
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
    sheet.querySelector('[data-order]').href = orderLink(currentItem);
  };
}

function openItem(id, { fromHash = false } = {}) {
  const item = ITEMS.find((entry) => entry.id === id);
  if (!item) return;
  currentItem = item;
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
    motion.pauseScroll();
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('is-open')));
    panel.focus({ preventScroll: true });
  }
  if (!fromHash) history.pushState(null, '', `#item/${id}`);
}

function closeItem({ fromHash = false } = {}) {
  if (sheet.hidden) return;
  sheet.classList.remove('is-open');
  document.documentElement.style.overflow = '';
  motion.resumeScroll();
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

// главная анимация — на первом экране: при перезагрузке не возвращаемся в середину страницы
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) scrollTo(0, 0);

document.querySelectorAll('[data-wa]').forEach((link) => {
  link.href = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent('Здравствуйте! Пишу с сайта AZRAUD STORE.')}`;
});
setupStatus();
prepareReveals();
renderDrop();
const catalog = setupCatalog();
setupLook();
setupBar();
if (motionOn) {
  motion.initMotion();
  motion.smoothScroll();
}

/** Заставка — один раз за сеанс и не при переходе по ссылке на вещь/раздел. */
function shouldPlayIntro() {
  if (!motionOn || location.hash) return false;
  try {
    if (sessionStorage.getItem('az-intro')) return false;
    sessionStorage.setItem('az-intro', '1');
  } catch { /* хранилище недоступно — показываем заставку */ }
  return true;
}

/* ---------------------------------------------------------------- появление первого экрана: boot → go → clean */
// boot: ждём шрифты, но не дольше 900 мс — вход не играет по невидимому тексту и не зависает без шрифтов.
// start: класс .go снимает паузу с CSS-появления (.appear, шкала задержек в site.css); каждому .appear — свой
// animationend → .is-in; если через два кадра анимации не идут — .is-in сразу всем. clean: снимает .anim и .go,
// когда доиграла последняя цифра (третья .stat), страховка — 3,4 с.

const root = document.documentElement;
let started = false, cleaned = false, safetyTimer = 0;

function boot(onReady) {
  let done = false;
  const ready = () => { if (done) return; done = true; clearTimeout(ceiling); onReady(); };
  const ceiling = setTimeout(ready, 900);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready, ready); else ready();
}

/** Каждому .appear — свой animationend → .is-in. Как { once: true }, но события детей (курсив em, звезда бейджа)
 *  всплывают к родителю — их пропускаем, слушатель снимается после своей анимации. */
function watchAppear() {
  const items = [...document.querySelectorAll('.appear')];
  for (const element of items) {
    const done = (event) => {
      if (event.target !== element) return;
      element.classList.add('is-in');
      element.removeEventListener('animationend', done);
    };
    element.addEventListener('animationend', done);
  }
  return items;
}

/** Страховка брифа: если через два rAF ни одна анимация появления не идёт — сразу .is-in всем .appear и .hero-photo. */
function ensureAppear(items) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const running = items.some((element) => element.getAnimations?.().some((animation) => animation.playState === 'running'));
    if (!running) document.querySelectorAll('.appear, .hero-photo').forEach((element) => element.classList.add('is-in'));
  }));
}

function start() {
  if (started) return;
  started = true;
  const items = watchAppear();
  addEventListener('animationend', onEnd, true);
  safetyTimer = setTimeout(clean, 3400);
  root.classList.add('go');
  ensureAppear(items);
}

function onEnd(event) {
  if (event.animationName === 'in-stat' && event.target.matches('.stat:last-child')) clean();
}

function clean() {
  if (cleaned) return;
  cleaned = true;
  clearTimeout(safetyTimer);
  removeEventListener('animationend', onEnd, true);
  root.classList.remove('anim', 'go');
}

/* ---------------------------------------------------------------- меню на весь экран (до 900 px) */
// Бургер переключает body.menu-open; ссылки меню, клик по пустому месту, Esc и переход к ширине ≥901 — закрывают.

function setupMenu() {
  const burger = document.getElementById('burger');
  const menu = document.getElementById('menu');
  const backdrop = document.querySelector('[data-menu-backdrop]');
  if (!burger || !menu) return;
  const isOpen = () => document.body.classList.contains('menu-open');
  const set = (open) => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  };
  burger.addEventListener('click', () => set(!isOpen()));
  menu.addEventListener('click', (event) => { if (event.target.closest('a') || event.target === menu) set(false); });
  backdrop?.addEventListener('click', () => set(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) { set(false); burger.focus(); }
  });
  const wide = matchMedia('(min-width: 901px)');
  const onWide = (event) => { if (event.matches && isOpen()) set(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide); else wide.addListener(onWide);
}

/* ---------------------------------------------------------------- лукбук: бесшовный круг из двух видео */
// Перед концом круга (за FADE секунд) вторая копия стартует с начала и проявляется поверх — шва не видно.
// «Уменьшить движение» — стоп-кадр первого кадра. Без JS работает атрибут loop: один заметный стык за круг.

function setupFilm() {
  const videoA = document.getElementById('bgVideoA');
  const videoB = document.getElementById('bgVideoB');
  if (!videoA || !videoB) return;
  if (reduceMotion) {
    videoA.removeAttribute('autoplay');
    videoA.pause();
    videoB.pause();
    try { videoA.currentTime = 0; } catch { /* кадр ещё не загружен — останется постер */ }
    return;
  }
  const FADE = 0.9;
  let current = videoA, next = videoB, swapping = false;
  const play = (video) => { const promise = video.play(); if (promise) promise.catch(() => {}); };
  play(videoA);
  const tick = () => {
    if (swapping || !current.duration) return;
    if (current.duration - current.currentTime > FADE) return;
    swapping = true;
    const out = current;
    next.currentTime = 0;
    play(next);
    next.classList.add('is-active');
    out.classList.remove('is-active');
    [current, next] = [next, out];
    setTimeout(() => { out.pause(); out.currentTime = 0; swapping = false; }, FADE * 1000 + 100);
  };
  videoA.addEventListener('timeupdate', tick);
  videoB.addEventListener('timeupdate', tick);
}

setupMenu();
setupFilm();
layoutHero();

boot(async () => {
  layoutHero();
  document.body.classList.remove('is-loading');
  const hero = document.querySelector('.hero');
  if (motionOn && shouldPlayIntro()) await motion.playIntro();
  start();
  if (motionOn) motion.dropHeroLetters(hero);
  // отдаём браузеру два кадра: появление первого экрана уже на компоновщике и не замирает,
  // пока ниже собираются ленты, закрепления и физика (на слабых машинах это сотни миллисекунд)
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (motionOn) {
    motion.heroScroll(hero);
    motion.heroWeight(hero);
    motion.marquee(document.querySelector('[data-marquee]'));
    motion.horizontalDrop(document.querySelector('.drop'));
    motion.scrubWords(document.querySelector('[data-scrub]'));
    motion.revealCards(catalog.cards);
    motion.tiltCards(catalog.grid);
    motion.drawStepLines(document.querySelector('.steps'));
    motion.cursorRing();
    motion.magnets();
    motion.tattooParallax();
    window.ScrollTrigger.refresh();
  }
  createPile(document.querySelector('[data-pile]'), { reduceMotion });
  syncHash();
  // ссылка на раздел (#catalog): после шрифтов, лент и закреплений высота страницы другая — докручиваем заново
  const section = /^#[a-z]+$/.test(location.hash) && document.querySelector(location.hash);
  if (section) section.scrollIntoView({ behavior: 'instant' });
});
let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layoutHero, 120); });
// фото героя догрузилось позже шрифтов — пересчитать ширину фигуры
document.querySelector('.hero-photo img')?.addEventListener('load', layoutHero);
