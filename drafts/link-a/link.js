// AZRAUD STORE — страница-визитка, черновик A «Витрина».
// Порядок как в брифе: A — вход (boot → go → clean), B — бургер, C — фоновое видео (последним).
// Скрипт подключён последним элементом <body>, поэтому разметка видео и меню уже существует.
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- A. вход: boot → go → clean */
  // boot: ждём шрифты, но не дольше 900 мс — вход не играет по невидимому тексту и не зависает без шрифтов.
  // start: класс .go запускает CSS-вход (шторка, строки из-под маски, пилюли из точки).
  // clean: снимает .anim и .go, когда доиграла контурная пилюля (pillIn у .btn-ghost), страховка — 2,6 с.
  var started = false, cleaned = false, bootTimer = 0, safetyTimer = 0;

  function boot() {
    bootTimer = setTimeout(start, 900);
    // принудительная раскладка: браузер начинает грузить шрифты сейчас, и fonts.ready ждёт именно их
    void document.body.offsetWidth;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(start, start);
    else start();
  }

  function start() {
    if (started) return;
    started = true;
    clearTimeout(bootTimer);
    addEventListener('animationend', onEnd, true);
    safetyTimer = setTimeout(clean, 2600);
    root.classList.add('go');
  }

  function onEnd(event) {
    // контурная кнопка — последняя на шкале входа
    if (event.animationName === 'pillIn' && event.target.classList.contains('btn-ghost')) clean();
  }

  function clean() {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(safetyTimer);
    removeEventListener('animationend', onEnd, true);
    // ни одно правило входа больше не совпадает — элементы в обычном состоянии
    root.classList.remove('anim', 'go');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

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

  /* ---------------------------------------------------------------- B. бургер (на 1160 px и уже) */
  (function burgerMenu() {
    var burger = document.getElementById('burger');
    var menu = document.getElementById('menu');
    if (!burger || !menu) return;

    function set(open) {
      menu.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    }

    burger.addEventListener('click', function (event) {
      event.stopPropagation();
      set(!menu.classList.contains('open'));
    });
    // клик по ссылке внутри меню — закрыть
    menu.addEventListener('click', function (event) {
      if (event.target.closest('a')) set(false);
    });
    // клик мимо меню и бургера — закрыть
    document.addEventListener('click', function (event) {
      if (menu.classList.contains('open') && !menu.contains(event.target) && !burger.contains(event.target)) set(false);
    });
    // Esc — закрыть и вернуть фокус на бургер
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menu.classList.contains('open')) {
        set(false);
        burger.focus();
      }
    });
  })();

  /* ---------------------------------------------------------------- C. фоновое видео: бесшовный круг из двух копий */
  // За FADE секунд до конца круга вторая копия стартует с начала и проявляется поверх — шва не видно.
  // «Уменьшить движение» — стоп-кадр первого кадра. Без JS работает атрибут loop: один заметный стык за круг.
  (function backgroundVideo() {
    var videoA = document.getElementById('bgVideoA');
    var videoB = document.getElementById('bgVideoB');
    if (!videoA || !videoB) return;

    if (reduceMotion) {
      videoA.removeAttribute('autoplay');
      videoA.pause();
      videoB.pause();
      // автозапуск мог успеть сдвинуть кадр-другой — держим первый, под него собрана композиция
      try { videoA.currentTime = 0; } catch (error) { /* кадр ещё не загружен — останется постер */ }
      return;
    }

    var FADE = 0.9;
    var cur = videoA, nxt = videoB, swapping = false;

    // некоторые браузеры игнорируют autoplay, пока не вызван play(); отклонённый промис глушим
    function play(video) {
      var promise = video.play();
      if (promise && promise.catch) promise.catch(function () {});
    }
    play(videoA);

    function tick() {
      if (swapping || !cur.duration) return;
      if (cur.duration - cur.currentTime > FADE) return;
      swapping = true;
      var out = cur;
      nxt.currentTime = 0;
      play(nxt);
      nxt.classList.add('is-active');
      out.classList.remove('is-active');
      cur = nxt;
      nxt = out;
      setTimeout(function () {
        out.pause();
        out.currentTime = 0;
        swapping = false;
      }, FADE * 1000 + 100);
    }

    videoA.addEventListener('timeupdate', tick);
    videoB.addEventListener('timeupdate', tick);
  })();
})();
