// Подвал: буквы AZRAUD и метки ('AZ Wide', единственный шрифт сайта) падают сверху и складываются в кучу (Matter.js 0.20, физика 2D).
// Размер тела берётся из готовой раскладки (offsetWidth/Height), поэтому куча строится, когда шрифт уже загружен (после boot в main.js).
// На ПК тела можно хватать мышью и бросать; на телефоне касание подбрасывает кучу — страница при этом прокручивается.
// Считается только пока подвал на экране. Без Matter.js или при «уменьшить движение» остаётся обычное слово.

const LETTERS = ['A', 'Z', 'R', 'A', 'U', 'D'];
const TAGS = [
  { text: 'оверсайз' },
  { text: 'baggy', kind: 'fill' },
  { html: '<em>crop</em>' },
  { text: 'Киевская 137', kind: 'accent' },
  { text: '11:00–20:00' },
  { text: 'доставка по СНГ', kind: 'fill' },
  { text: 'новое каждую неделю' },
];

export function createPile(stage, { reduceMotion }) {
  const Matter = window.Matter;
  if (!Matter || reduceMotion || !stage) return;
  const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Events } = Matter;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hint = stage.querySelector('[data-pile-hint]');

  let engine = null, items = [], running = false, started = false, frame = 0, builtWidth = 0;

  function build() {
    clear();
    const width = stage.clientWidth, height = stage.clientHeight;
    builtWidth = width;
    engine = Engine.create({ gravity: { y: 1.15 } });
    const wall = { isStatic: true, render: { visible: false } };
    Composite.add(engine.world, [
      Bodies.rectangle(width / 2, height + 60, width * 3, 120, wall),
      Bodies.rectangle(-60, height / 2 - 600, 120, height * 4, wall),
      Bodies.rectangle(width + 60, height / 2 - 600, 120, height * 4, wall),
    ]);
    // буквы — 'AZ Wide' 800, как огромное название на первом экране; метки — тот же шрифт (с 006 он один на весь сайт),
    // «crop» в метке — тонкий вес того же шрифта (em). Буквы широкие — размер чуть меньше шестой части ширины
    stage.style.setProperty('--pile-size', `${Math.min(width / 6.2, 220).toFixed(0)}px`);

    const spawn = (element, delay, x) => {
      element.classList.add('pile__body');
      element.setAttribute('aria-hidden', 'true');
      stage.append(element);
      const w = element.offsetWidth, h = element.offsetHeight;
      const isLetter = element.classList.contains('pile__letter');
      // у буквы тело чуть уже рамки (боковые поля шрифта), по высоте — ровно рамка: иначе буквы проваливаются под пол
      const body = Bodies.rectangle(x, -h - 40, w * (isLetter ? 0.86 : 1), h, {
        chamfer: { radius: isLetter ? 6 : h / 2 - 1 },
        restitution: isLetter ? 0.28 : 0.45,
        friction: 0.6,
        frictionAir: 0.012,
        angle: (Math.random() - 0.5) * 0.9,
      });
      const item = { element, body, w, h, delay, added: false };
      element.style.transform = `translate(${x - w / 2}px, ${-h * 2}px)`;
      items.push(item);
    };

    LETTERS.forEach((char, index) => {
      const letter = document.createElement('span');
      letter.className = 'pile__letter';
      letter.textContent = char;
      spawn(letter, index * 140, width * (0.12 + index * 0.155));
    });
    TAGS.forEach((tag, index) => {
      const pill = document.createElement('span');
      pill.className = `pile__tag${tag.kind ? ` pile__tag--${tag.kind}` : ''}`;
      if (tag.html) pill.innerHTML = tag.html; else pill.textContent = tag.text;
      spawn(pill, 900 + index * 160, width * (0.15 + Math.random() * 0.7));
    });

    if (finePointer) {
      const mouse = Mouse.create(stage);
      // колесо мыши над подвалом должно прокручивать страницу, а не съедаться физикой
      mouse.element.removeEventListener('wheel', mouse.mousewheel);
      mouse.element.removeEventListener('mousewheel', mouse.mousewheel);
      mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);
      const drag = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.2, damping: 0.1, render: { visible: false } } });
      Composite.add(engine.world, drag);
      Events.on(drag, 'startdrag', () => stage.classList.add('is-grabbing'));
      Events.on(drag, 'enddrag', () => stage.classList.remove('is-grabbing'));
      stage.classList.add('can-drag');
      if (hint) hint.textContent = 'Буквы можно хватать и бросать';
    } else if (hint) {
      hint.textContent = 'Коснитесь — встряхнём';
    }
    started = performance.now();
  }

  function clear() {
    items.forEach((item) => item.element.remove());
    items = [];
    if (engine) { Composite.clear(engine.world, false); Engine.clear(engine); }
    engine = null;
  }

  function step(now) {
    if (!running) return;
    for (const item of items) {
      if (!item.added && now - started >= item.delay) { Composite.add(engine.world, item.body); item.added = true; }
    }
    Engine.update(engine, 1000 / 60);
    for (const item of items) {
      if (!item.added) continue;
      const { x, y } = item.body.position;
      item.element.style.transform = `translate(${(x - item.w / 2).toFixed(1)}px, ${(y - item.h / 2).toFixed(1)}px) rotate(${item.body.angle.toFixed(3)}rad)`;
    }
    frame = requestAnimationFrame(step);
  }

  // запуск — когда подвал показался; пауза — когда ушёл с экрана
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      if (!engine) { stage.classList.add('is-live'); build(); }
      if (!running) { running = true; frame = requestAnimationFrame(step); }
    } else {
      running = false;
      cancelAnimationFrame(frame);
    }
  }, { threshold: 0.25 }).observe(stage);

  // касание на телефоне: подбросить всё вверх
  if (!finePointer) {
    stage.addEventListener('click', () => {
      for (const item of items) {
        if (!item.added) continue;
        Body.setVelocity(item.body, { x: (Math.random() - 0.5) * 14, y: -10 - Math.random() * 10 });
        Body.setAngularVelocity(item.body, (Math.random() - 0.5) * 0.4);
      }
    });
  }

  // заметная смена ширины — заново (буквы снова падают)
  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (engine && Math.abs(stage.clientWidth - builtWidth) > 80) build(); }, 250);
  });
}
