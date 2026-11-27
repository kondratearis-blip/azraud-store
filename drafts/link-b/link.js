/* AZRAUD STORE — страница-визитка, черновик B «Кадр».
   Подключён последним элементом <body>, поэтому вся разметка уже существует.
   Порядок как в брифе: A — вход boot → go → clean; затем мелочи страницы (статус «открыто», пауза ленты);
   B — бургер; C — бесшовное видео из двух копий (последним). */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- A. Вход: boot → go → clean */
  // boot: ждём шрифты, но не дольше 900 мс — вход не играет по невидимому тексту и не зависает без шрифтов.
  // start: класс .go запускает CSS-вход; clean: снимает .anim и .go, когда доиграла последняя на шкале
  // контурная кнопка (pillIn у .btn-ghost). Страховка — 2,6 с.
  var bootTimer = 0;
  var safetyTimer = 0;
  var started = false;
  var cleaned = false;

  function boot() {
    bootTimer = setTimeout(start, 900);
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
    if (event.animationName === 'pillIn' && event.target.classList.contains('btn-ghost')) clean();
  }

  function clean() {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(safetyTimer);
    removeEventListener('animationend', onEnd, true);
    root.classList.remove('anim', 'go');
  }

  // .anim ставит инлайн-скрипт в <head> (и не ставит при «уменьшить движение») — без него входа нет
  if (root.classList.contains('anim')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  /* ---------------------------------------------------------------- Статус «открыто сейчас» */
  // Магазин работает каждый день 11:00–20:00 по Бишкеку (UTC+6, без перехода на летнее время).
  (function () {
    var status = document.querySelector('[data-status]');
    if (!status) return;
    var now = new Date();
    var minutes = ((now.getUTCHours() + 6) % 24) * 60 + now.getUTCMinutes();
    var open = minutes >= 11 * 60 && minutes < 20 * 60;
    status.textContent = open ? 'открыто' : 'закрыто';
    status.classList.toggle('is-closed', !open);
    status.hidden = false;
  })();

  /* ---------------------------------------------------------------- Пауза ленты */
  // Лента движется дольше 5 секунд — по WCAG её можно остановить. Логику круга (C) не трогаем:
  // на паузе нет timeupdate, поэтому подмена копий тоже стоит.
  (function () {
    var button = document.querySelector('[data-pause]');
    var videoA = document.getElementById('bgVideoA');
    var videoB = document.getElementById('bgVideoB');
    if (!button || !videoA || !videoB) return;
    if (reduceMotion) { button.hidden = true; return; }
    var paused = false;
    button.addEventListener('click', function () {
      paused = !paused;
      if (paused) {
        videoA.pause();
        videoB.pause();
      } else {
        var active = videoA.classList.contains('is-active') ? videoA : videoB;
        var promise = active.play();
        if (promise && promise.catch) promise.catch(function () {});
      }
      button.classList.toggle('is-paused', paused);
      button.setAttribute('aria-label', paused ? 'Включить видео' : 'Остановить видео');
    });
  })();

  /* ---------------------------------------------------------------- B. Бургер (1160 px и уже) */
  (function () {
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
    menu.addEventListener('click', function (event) {
      if (event.target.closest('a')) set(false);
    });
    document.addEventListener('click', function (event) {
      if (menu.classList.contains('open') && !menu.contains(event.target) && !burger.contains(event.target)) set(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menu.classList.contains('open')) {
        set(false);
        burger.focus();
      }
    });
  })();

  /* ---------------------------------------------------------------- C. Видео: бесшовный круг из двух копий */
  // За FADE секунд до конца вторая копия стартует с начала и проявляется поверх — шва не видно.
  // «Уменьшить движение» — стоп-кадр первого кадра. Без JS работает атрибут loop: один заметный стык за круг.
  (function () {
    var videoA = document.getElementById('bgVideoA');
    var videoB = document.getElementById('bgVideoB');
    if (!videoA || !videoB) return;

    if (reduceMotion) {
      videoA.removeAttribute('autoplay');
      videoA.pause();
      videoB.pause();
      // автозапуск мог успеть продвинуть кадр-другой — держим первый, под него собрана композиция
      try { videoA.currentTime = 0; } catch (error) { /* метаданные ещё не загружены — виден постер */ }
      return;
    }

    var FADE = 0.9;
    var cur = videoA;
    var nxt = videoB;
    var swapping = false;

    // часть браузеров игнорирует autoplay, пока не вызван play(); отказ в автозапуске глушим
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
