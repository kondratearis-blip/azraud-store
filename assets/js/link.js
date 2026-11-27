// AZRAUD STORE — страница-визитка (стиль v3 «Ночь», спецификация 004).
// Появление целиком на CSS (.appear--*); скрипт делает только то, что в брифе:
// 1) каждому .appear — свой animationend → класс is-in; 2) страховка двумя rAF;
// 3–5) меню на весь экран: бургер, ссылки, пустое место и Esc закрывают, переход к ≥ 901 px закрывает;
// плюс сохранённое из прежней версии: статус «открыто» по времени Бишкека.
(function () {
  'use strict';

  var body = document.body;

  /* ---------------------------------------------------------------- 1. появление: animationend → is-in */
  // Ждём именно своё событие: animationend всплывает, и вложенная анимация (em в строке заголовка,
  // звезда в бейдже) не должна раньше времени снять анимацию с родителя — тогда подписываемся заново.
  var items = document.querySelectorAll('.appear');

  function arm(element) {
    element.addEventListener('animationend', function (event) {
      if (event.target !== element) { arm(element); return; }
      element.classList.add('is-in');
    }, { once: true });
  }
  Array.prototype.forEach.call(items, arm);

  /* ---------------------------------------------------------------- 2. страховка: анимации не идут — всё показать сразу */
  // Через два кадра проверяем первый .appear: если анимации у него нет или она не играет
  // (старый браузер, отключённые анимации), ставим is-in всем .appear и фото героя.
  function animationsRunning() {
    var probe = items[0];
    if (!probe) return true;
    if (getComputedStyle(probe).animationName === 'none') return false;
    if (!probe.getAnimations) return true;
    return probe.getAnimations().some(function (animation) { return animation.playState === 'running'; });
  }

  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      if (animationsRunning()) return;
      Array.prototype.forEach.call(document.querySelectorAll('.appear, .hero-photo'), function (element) {
        element.classList.add('is-in');
      });
    });
  });

  /* ---------------------------------------------------------------- 3–5. меню на весь экран (≤ 900 px) */
  (function menu() {
    var burger = document.getElementById('burger');
    var nav = document.getElementById('menu');
    if (!burger || !nav) return;

    function set(open) {
      body.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    }

    // 3. бургер переключает меню
    burger.addEventListener('click', function () {
      set(!body.classList.contains('menu-open'));
    });

    // 4. ссылка в меню, тап по пустому месту меню и Esc закрывают (после Esc фокус возвращается на бургер).
    // Навигация на телефоне занимает весь экран поверх подложки, поэтому «пустое место» — это сама nav,
    // как на главной (main.js setupMenu); подложку тоже слушаем на случай, если она окажется сверху.
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a') || event.target === nav) set(false);
    });
    var backdrop = document.querySelector('.menu-backdrop');
    if (backdrop) backdrop.addEventListener('click', function () { set(false); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && body.classList.contains('menu-open')) {
        set(false);
        burger.focus();
      }
    });

    // 5. окно стало шире 900 px — меню закрываем
    var wide = window.matchMedia('(min-width: 901px)');
    function onWide() { if (wide.matches) set(false); }
    if (wide.addEventListener) wide.addEventListener('change', onWide);
    else if (wide.addListener) wide.addListener(onWide);
  })();

  /* ---------------------------------------------------------------- открыто ли сейчас (время Бишкека, UTC+6) */
  (function status() {
    var box = document.querySelector('[data-status]');
    var text = document.querySelector('[data-status-text]');
    if (!box || !text) return;
    var now = new Date();
    var minutes = ((now.getUTCHours() + 6) % 24) * 60 + now.getUTCMinutes();
    var open = minutes >= 11 * 60 && minutes < 20 * 60;
    text.textContent = open ? 'Сейчас открыто' : minutes < 11 * 60 ? 'Откроемся в 11:00' : 'Откроемся завтра в 11:00';
    box.classList.toggle('is-closed', !open);
    box.hidden = false;
  })();
})();
