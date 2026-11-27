// AZRAUD STORE — сильное движение на GSAP (ScrollTrigger, Flip) и Lenis. Всё здесь работает только когда
// main.js включил класс .motion: GSAP загружен и в системе не выбрано «уменьшить движение».
// Принцип тот же, что у всего сайта: всё приходит сверху.

const { gsap, ScrollTrigger, Flip } = window;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
let lenis = null;

export function initMotion() {
  gsap.registerPlugin(ScrollTrigger, Flip);
  ScrollTrigger.config({ ignoreMobileResize: true });
  // Пересчёт ScrollTrigger (фильтр каталога, ресайз, переход по #ссылке) на середине страницы: он прокручивает к 0,
  // меряет триггеры и возвращается. На html стоит scroll-behavior: smooth; ScrollTrigger отключает его стилем,
  // но Chrome для scrollTo(0, 0) стиль не пересчитывает и едет к 0 плавно — замер идёт с середины страницы,
  // старт ленты «Новое» уходит в минус, на первом экране она закрепляется поверх визитки, а буквы
  // AZRAUD / STORE разлетаются. Поэтому перед пересчётом отключаем плавность сами и сразу применяем стиль;
  // после пересчёта возвращаем плавные якоря из CSS.
  const root = document.documentElement;
  ScrollTrigger.addEventListener('refreshInit', () => {
    root.style.scrollBehavior = 'auto';
    void getComputedStyle(root).scrollBehavior;
  });
  ScrollTrigger.addEventListener('refresh', () => {
    requestAnimationFrame(() => root.style.removeProperty('scroll-behavior'));
  });
}

/* ---------------------------------------------------------------- плавная прокрутка (только мышь) */

export function smoothScroll() {
  if (!finePointer || !window.Lenis) return null;
  lenis = new window.Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  // якоря (#catalog, #look…) — плавно через Lenis; ссылка «к содержимому» и окна вещей остаются как есть
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.classList.contains('skip')) return;
    const hash = link.getAttribute('href');
    if (hash === '#' || hash.startsWith('#item/')) return;
    const target = document.querySelector(hash);
    if (!target) return;
    event.preventDefault();
    lenis.scrollTo(hash === '#top' ? 0 : target, { offset: -60, duration: 1.4 });
  });
  return lenis;
}

export const pauseScroll = () => lenis?.stop();
export const resumeScroll = () => lenis?.start();

/* ---------------------------------------------------------------- заставка */

/** Почти чёрная шторка со светлым счётчиком 000→100; промис выполняется, когда шторка начинает уезжать вверх. */
export function playIntro() {
  return new Promise((resolve) => {
    const intro = document.createElement('div');
    intro.className = 'intro';
    intro.setAttribute('aria-hidden', 'true');
    intro.innerHTML = '<span class="intro__line"></span><p class="label intro__note">AZRAUD STORE · Бишкек</p><p class="intro__count">000</p>';
    document.body.append(intro);
    const count = intro.querySelector('.intro__count');
    const counter = { value: 0 };
    gsap.timeline({ onComplete: () => intro.remove() })
      .to(counter, { value: 100, duration: 1.3, ease: 'power2.inOut', onUpdate: () => { count.textContent = String(Math.round(counter.value)).padStart(3, '0'); } }, 0)
      .to(intro.querySelector('.intro__line'), { scaleX: 1, duration: 1.3, ease: 'power2.inOut' }, 0)
      .to(count, { yPercent: 40, opacity: 0, duration: 0.35, ease: 'power2.in' }, 1.35)
      .add(resolve, 1.45)
      .to(intro, { yPercent: -100, duration: 0.95, ease: 'expo.inOut' }, 1.45);
  });
}

/* ---------------------------------------------------------------- AZRAUD / STORE */

/** Буквы огромного названия падают сверху в случайном порядке с отскоком — дополнительный слой поверх CSS-появления.
 *  Укладываются к ~1,7 с, раньше цифр внизу экрана (1,12–2,34 с), как требует шкала задержек. */
export function dropHeroLetters(hero) {
  const name = hero.querySelector('[data-name]');
  const letters = name.querySelectorAll('.ch > span');
  // до падения название спрятано в CSS (.motion .hero__name), иначе мелькнуло бы до заставки
  name.style.visibility = 'visible';
  gsap.fromTo(letters,
    { y: 0, yPercent: -150, rotation: () => gsap.utils.random(-35, 35) },
    { y: 0, yPercent: 0, rotation: 0, duration: 1.1, ease: 'bounce.out', stagger: { each: 0.055, from: 'random' } });
}

/** При прокрутке буквы разлетаются вверх с разной скоростью, фигура уходит с лёгким параллаксом. */
export function heroScroll(hero) {
  const chars = hero.querySelectorAll('[data-name] .ch');
  const lift = [95, 45, 130, 60, 150, 80, 70, 120, 55, 140, 90];
  const turn = [-9, 6, -4, 10, -7, 5, 8, -6, 4, -10, 7];
  const scroll = { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 };
  gsap.to(chars, { yPercent: (index) => -lift[index % lift.length], rotation: (index) => turn[index % turn.length], ease: 'none', scrollTrigger: scroll });
  gsap.to(hero.querySelector('.hero-photo__fig'), { yPercent: -8, ease: 'none', scrollTrigger: { ...scroll } });
}

/** Под курсором буквы «худеют»: 'AZ Wide' 800 → 420 (переменный шрифт Unbounded). */
export function heroWeight(hero) {
  if (!finePointer) return;
  const BASE = 800, THIN = 380;
  const letters = [...hero.querySelectorAll('[data-name] .ch > span')];
  const weights = letters.map(() => BASE);
  const written = letters.map(() => BASE);
  let pointerX = -1e4, pointerY = -1e4, active = true;
  hero.addEventListener('pointermove', (event) => { pointerX = event.clientX; pointerY = event.clientY; });
  hero.addEventListener('pointerleave', () => { pointerX = pointerY = -1e4; });
  ScrollTrigger.create({ trigger: hero, start: 'top bottom', end: 'bottom top', onToggle: (self) => { active = self.isActive; } });
  gsap.ticker.add(() => {
    if (!active) return;
    const radius = innerWidth * 0.26;
    // сначала читаем положения, потом пишем вес — без лишних пересчётов раскладки
    const rects = letters.map((letter) => letter.getBoundingClientRect());
    rects.forEach((rect, index) => {
      const distance = Math.hypot(pointerX - (rect.left + rect.width / 2), pointerY - (rect.top + rect.height / 2));
      const near = Math.max(0, 1 - distance / radius);
      const target = BASE - THIN * near * near * (3 - 2 * near);
      weights[index] += (target - weights[index]) * 0.14;
    });
    // пишем только заметные изменения — когда курсор далеко, стиль не трогаем вовсе
    letters.forEach((letter, index) => {
      const weight = Math.round(weights[index]);
      if (weight !== written[index]) { letter.style.fontWeight = String(weight); written[index] = weight; }
    });
  });
}

/* ---------------------------------------------------------------- тату-узор: лёгкий параллакс */

/** Узор на фоне отстаёт от прокрутки на 12 % — кажется, что он лежит глубже содержимого. Только ПК с мышью
 *  (сюда попадаем лишь при включённом движении — без «уменьшить движение»). Сдвиг пишется в --tattoo-y
 *  (в site.css зарегистрирован как ненаследуемый) только у поверхностей на экране и только когда прокрутка сменилась.
 *  Видимость — по тем же прямоугольникам, без IntersectionObserver: его ответ приходит позже кадра, и раздел,
 *  въехавший в момент остановки прокрутки, оставался бы со старым сдвигом до следующей прокрутки (узор прыгал бы).
 *  Закреплённая лента «Новое» стоит на месте — её узор тоже стоит, пока вещи едут вбок. */
export function tattooParallax() {
  if (!finePointer) return;
  const RATE = 0.12;
  const surfaces = [document.body, ...document.querySelectorAll('.hero, .marquee, .drop__pin, .is-grey')];
  const written = new WeakMap();
  let lastScroll = NaN;
  gsap.ticker.add(() => {
    if (scrollY === lastScroll) return;
    lastScroll = scrollY;
    // сначала читаем положения всех поверхностей, потом пишем сдвиг только тем, что на экране, —
    // одна раскладка за кадр, вне экрана ничего не перерисовывается
    const height = innerHeight;
    const shifts = surfaces.map((surface) => [surface, surface.getBoundingClientRect()]);
    for (const [surface, rect] of shifts) {
      if (rect.bottom < 0 || rect.top > height) continue;
      const shift = Math.round(-rect.top * RATE * 2) / 2;
      if (written.get(surface) === shift) continue;
      surface.style.setProperty('--tattoo-y', `${shift}px`);
      written.set(surface, shift);
    }
  });
}

/* ---------------------------------------------------------------- бегущая строка */

/** Скорость и наклон зависят от скорости прокрутки, направление — от её направления. */
export function marquee(root) {
  const track = root.querySelector('[data-marquee-track]');
  const original = [...track.children];
  for (let copy = 0; copy < 3; copy++) original.forEach((node) => track.append(node.cloneNode(true)));
  let setWidth = 0;
  const measure = () => { setWidth = track.scrollWidth / 4; };
  measure();
  ScrollTrigger.addEventListener('refresh', measure);

  let x = 0, direction = 1, boost = 0, skew = 0, visible = false;
  ScrollTrigger.create({
    trigger: root, start: 'top bottom', end: 'bottom top',
    onToggle: (self) => { visible = self.isActive; },
    onUpdate: (self) => {
      direction = self.direction;
      boost = Math.min(Math.abs(self.getVelocity()) / 900, 6);
    },
  });
  gsap.ticker.add((time, deltaMs) => {
    if (!visible || !setWidth) return;
    const speed = 70 * (1 + boost * 3);
    x -= direction * speed * (deltaMs / 1000);
    x = ((x % setWidth) - setWidth) % setWidth;
    skew += ((-direction * boost * 2.2) - skew) * 0.1;
    boost *= 0.94;
    track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
  });
}

/* ---------------------------------------------------------------- новое поступление: лента вбок */

export function horizontalDrop(section) {
  const pin = section.querySelector('[data-drop-pin]');
  const track = section.querySelector('[data-drop-track]');
  const progress = section.querySelector('[data-drop-progress]');
  const distance = () => Math.max(0, track.scrollWidth - pin.clientWidth);
  const slide = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: pin, start: 'top top', end: () => `+=${distance()}`,
      pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (self) => { progress.style.transform = `scaleX(${self.progress.toFixed(4)})`; },
    },
  });
  // каждая вещь: фото проявляется из увеличения, название падает сверху, когда карточка въезжает в кадр
  section.querySelectorAll('.drop__item, .drop__end').forEach((item) => {
    const image = item.querySelector('img');
    if (image) {
      gsap.fromTo(image, { scale: 1.35 }, {
        scale: 1, ease: 'none',
        scrollTrigger: { trigger: item, containerAnimation: slide, start: 'left right', end: 'center center', scrub: true },
      });
    }
    ScrollTrigger.create({ trigger: item, containerAnimation: slide, start: 'left 92%', onEnter: () => item.classList.add('is-in') });
  });
  // текст вступления — когда лента доезжает до экрана
  ScrollTrigger.create({ trigger: pin, start: 'top 70%', onEnter: () => section.querySelector('.drop__intro').querySelectorAll('[data-reveal]').forEach((element) => element.classList.add('is-in')) });
}

/* ---------------------------------------------------------------- манифест */

/** Слова абзаца проявляются по мере прокрутки (0,12 → 1). */
export function scrubWords(element) {
  const words = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const fragment = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { fragment.append(document.createTextNode(' ')); continue; }
          const word = document.createElement('span');
          word.textContent = part;
          words.push(word);
          fragment.append(word);
        }
        child.replaceWith(fragment);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    }
  };
  element.setAttribute('aria-label', element.textContent.trim().replace(/\s+/g, ' '));
  walk(element);
  words.forEach((word) => word.setAttribute('aria-hidden', 'true'));
  gsap.fromTo(words, { opacity: 0.12 }, {
    opacity: 1, ease: 'none', stagger: 0.1,
    scrollTrigger: { trigger: element, start: 'top 80%', end: 'bottom 45%', scrub: true },
  });
}

/* ---------------------------------------------------------------- каталог */

/** Карточки падают сверху пачками по мере прокрутки. */
export function revealCards(cards) {
  // y: 0 — сбрасываем CSS-сдвиг карточки (.js .card), дальше двигает только GSAP
  gsap.set(cards, { opacity: 0, y: 0, yPercent: -12 });
  ScrollTrigger.batch(cards, {
    start: 'top 92%',
    onEnter: (batch) => gsap.to(batch, { opacity: 1, yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.08, overwrite: true }),
  });
}

/** Смена раздела: карточки переезжают на новые места, лишние сжимаются, новые падают сверху. */
export function flipFilter(cards, apply) {
  const state = Flip.getState(cards);
  apply();
  Flip.from(state, {
    duration: 0.8, ease: 'power3.inOut', absolute: true, scale: true,
    onEnter: (elements) => gsap.fromTo(elements, { opacity: 0, yPercent: -25 }, { opacity: 1, yPercent: 0, duration: 0.8, ease: 'expo.out', delay: 0.2 }),
    onLeave: (elements) => gsap.to(elements, { opacity: 0, scale: 0.85, duration: 0.35 }),
    onComplete: () => {
      // карточки, которые остались на месте, но ещё не проявлялись прокруткой, — показываем
      const hidden = cards.filter((card) => !card.classList.contains('is-hidden') && Number(gsap.getProperty(card, 'opacity')) < 1);
      if (hidden.length) gsap.to(hidden, { opacity: 1, yPercent: 0, duration: 0.5, stagger: 0.05 });
      // пересчёт — в следующем кадре, когда Flip уже снял absolute-позиции и раскладка устоялась
      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
  });
}

/** Наклон фото карточки за курсором. */
export function tiltCards(grid) {
  if (!finePointer) return;
  const movers = new WeakMap();
  const moverFor = (media) => {
    if (!movers.has(media)) {
      gsap.set(media, { transformPerspective: 900 });
      movers.set(media, {
        rotateX: gsap.quickTo(media, 'rotationX', { duration: 0.6, ease: 'power3' }),
        rotateY: gsap.quickTo(media, 'rotationY', { duration: 0.6, ease: 'power3' }),
      });
    }
    return movers.get(media);
  };
  grid.addEventListener('pointermove', (event) => {
    const media = event.target.closest('.card__media');
    if (!media) return;
    const rect = media.getBoundingClientRect();
    const mover = moverFor(media);
    mover.rotateY(((event.clientX - rect.left) / rect.width - 0.5) * 12);
    mover.rotateX(-((event.clientY - rect.top) / rect.height - 0.5) * 12);
  });
  grid.addEventListener('pointerout', (event) => {
    const media = event.target.closest('.card__media');
    if (!media || media.contains(event.relatedTarget)) return;
    const mover = moverFor(media);
    mover.rotateX(0);
    mover.rotateY(0);
  });
}

/* ---------------------------------------------------------------- как заказать */

export function drawStepLines(list) {
  gsap.fromTo(list.querySelectorAll('.steps__line'), { scaleX: 0 }, {
    scaleX: 1, ease: 'none', stagger: 0.2,
    scrollTrigger: { trigger: list, start: 'top 88%', end: 'top 40%', scrub: true },
  });
}

/* ---------------------------------------------------------------- курсор и магнитные кнопки */

export function cursorRing() {
  if (!finePointer) return;
  const ring = document.createElement('div');
  ring.className = 'cursor is-hidden';
  ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<span class="cursor__label"></span>';
  document.body.append(ring);
  const label = ring.firstElementChild;
  const moveX = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power3' });
  const moveY = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power3' });
  addEventListener('pointermove', (event) => { moveX(event.clientX); moveY(event.clientY); ring.classList.remove('is-hidden'); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => ring.classList.add('is-hidden'));
  document.addEventListener('pointerover', (event) => {
    const target = event.target.closest('[data-cursor], [data-item]');
    ring.classList.toggle('is-big', Boolean(target));
    if (target) label.textContent = target.dataset.cursor || 'Смотреть';
  });
}

export function magnets() {
  if (!finePointer) return;
  document.querySelectorAll('[data-magnet]').forEach((element) => {
    const moveX = gsap.quickTo(element, 'x', { duration: 0.5, ease: 'power3' });
    const moveY = gsap.quickTo(element, 'y', { duration: 0.5, ease: 'power3' });
    element.addEventListener('pointermove', (event) => {
      const rect = element.getBoundingClientRect();
      moveX((event.clientX - (rect.left + rect.width / 2)) * 0.3);
      moveY((event.clientY - (rect.top + rect.height / 2)) * 0.3);
    });
    element.addEventListener('pointerleave', () => gsap.to(element, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }));
  });
}
