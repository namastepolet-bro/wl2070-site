/* WL2070 · полигон lx · переключение языка «в то же место» и возврат с этажа.
   Страница работает и без этого файла: ссылки языков ведут в начало другой версии,
   возврат с этажа — в начало английской статьи. Скрипт только уточняет адреса.
   Память: localStorage  wl2070-lang  (язык, в котором читали статью),
                         wl2070-from  (путь#якорь, откуда ушли на этаж),
                         wl2070-from-at (номер абзаца внутри раздела, для точного возврата),
                         wl2070-lx-mode (только полигон: «раздел» или «абзац»);
           sessionStorage wl2070-spot (передача места при смене языка, живёт секунды).
   Никаких переходов при входе: язык страницы выбирает только читатель. */
(function () {
  'use strict';

  // Общая схема якорей, по порядку чтения. Одинакова для трёх языков.
  var ORDER = ['wl2070', 's1', 's1a', 's2', 's3', 's4', 's4a', 's4b', 's5', 'mathmodel',
    'team-a', 'a1', 'a2', 'a2s', 'a3', 'a-sum', 'team-b', 'b1', 'b2', 'b3', 'kt', 'end'];
  // Якорь, которого нет в языке, заменяется ближайшим местом.
  var ALIAS = { ar: { kt: 'end' } };
  // Языки со старым строением раздела Б: там только начало раздела, без счёта абзацев.
  var OLD_B = { ar: true };
  var B_IDS = { 'team-b': 1, b1: 1, b2: 1, b3: 1, kt: 1, end: 1 };

  var K_LANG = 'wl2070-lang', K_FROM = 'wl2070-from', K_AT = 'wl2070-from-at',
    K_MODE = 'wl2070-lx-mode', K_SPOT = 'wl2070-spot';

  function get(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function put(store, k, v) { try { window[store].setItem(k, v); } catch (e) { } }
  function drop(store, k) { try { window[store].removeItem(k); } catch (e) { } }
  function abs(href) { var a = document.createElement('a'); a.href = href; return a; }

  var root = document.documentElement;
  var kind = root.getAttribute('data-lx');

  if (kind === 'floor') { floor(); return; }
  if (kind !== 'article') return;

  var LANG = (root.getAttribute('lang') || 'en').slice(0, 2);
  var header = document.querySelector('header.top');

  function headH() { return header ? header.getBoundingClientRect().height : 0; }
  function setHead() { root.style.setProperty('--lx-head', Math.round(headH()) + 'px'); }
  function topOf(el) { return el.getBoundingClientRect().top + window.pageYOffset; }

  function anchors() {
    var out = [];
    for (var i = 0; i < ORDER.length; i++) {
      var el = document.getElementById(ORDER[i]);
      if (el) out.push({ id: ORDER[i], el: el });
    }
    return out;
  }

  // Линия чтения: чуть ниже шапки, на четверть свободного экрана.
  function readingY() {
    var h = headH();
    return window.pageYOffset + h + Math.max(56, 0.25 * (window.innerHeight - h));
  }

  // Раздел, в котором стоит точка y (по умолчанию — линия чтения).
  function sectionAt(y) {
    var list = anchors(), cur = null, next = null;
    for (var i = 0; i < list.length; i++) {
      if (topOf(list[i].el) <= y + 1) { cur = list[i]; next = list[i + 1] || null; } else break;
    }
    if (!cur) return null;
    return { id: cur.id, el: cur.el, top: topOf(cur.el), end: next ? topOf(next.el) : document.documentElement.scrollHeight };
  }

  // Абзацы и другие блоки текста внутри раздела (верхнего уровня, без вложенных).
  var BLOCK = 'p, li, pre, aside, blockquote, h2, h3, h4, table, details, .cart, .rbox, .chord, .rf, .catalog';
  function blocks(sec) {
    var all = document.querySelectorAll('.sheet ' + BLOCK.split(', ').join(', .sheet '));
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (b.parentElement && b.parentElement.closest(BLOCK)) continue;
      if (b.offsetParent === null && b.tagName !== 'DETAILS') continue;
      var t = topOf(b);
      if (t >= sec.top - 1 && t < sec.end - 1) out.push(b);
    }
    return out;
  }

  function mode() { return get('localStorage', K_MODE) === 'section' ? 'section' : 'para'; }

  // Где стоит читатель: раздел, номер блока на линии чтения, его сдвиг от верха окна.
  function spotAt(y) {
    var sec = sectionAt(y);
    if (!sec) return null;
    var bl = blocks(sec), k = -1;
    for (var i = 0; i < bl.length; i++) { if (topOf(bl[i]) <= y + 1) k = i; else break; }
    var d = k >= 0 ? bl[k].getBoundingClientRect().top : 0;
    return { id: sec.id, k: k, n: bl.length, d: Math.round(d) };
  }

  // Точка чтения: если заголовок раздела стоит прямо под шапкой (читатель только что
  // пришёл к нему), это его раздел; иначе — линия чтения.
  function hereY() {
    var hb = window.pageYOffset + headH(), list = anchors();
    for (var i = 0; i < list.length; i++) {
      var t = topOf(list[i].el);
      if (t > hb + 64) break;
      if (t >= hb - 6) return t;
    }
    return readingY();
  }

  function targetId(lang, id) { return (ALIAS[lang] && ALIAS[lang][id]) || id; }

  // ---- ссылки языков ----
  var langLinks = [].slice.call(document.querySelectorAll('nav.lang a[data-lx-lang]'));
  langLinks.forEach(function (a) { a.setAttribute('data-lx-base', a.getAttribute('href').split('#')[0]); });

  function retarget() {
    var sec = sectionAt(hereY());
    langLinks.forEach(function (a) {
      var lg = a.getAttribute('data-lx-lang');
      if (lg === LANG) return;
      a.setAttribute('href', a.getAttribute('data-lx-base') + (sec ? '#' + targetId(lg, sec.id) : ''));
    });
  }

  langLinks.forEach(function (a) {
    a.addEventListener('click', function () {
      var lg = a.getAttribute('data-lx-lang');
      put('localStorage', K_LANG, lg);
      if (lg === LANG) return;
      retarget();
      var sp = spotAt(hereY());
      if (sp) {
        var tid = targetId(lg, sp.id);
        var exact = mode() === 'para' && tid === sp.id && !(B_IDS[sp.id] && (OLD_B[lg] || OLD_B[LANG]));
        put('sessionStorage', K_SPOT, JSON.stringify({
          to: abs(a.getAttribute('data-lx-base')).pathname, id: tid,
          k: exact ? sp.k : -1, n: sp.n, d: sp.d, t: Date.now()
        }));
      }
    });
  });

  // ---- ссылки на этаж: запомнить, откуда ушли ----
  [].slice.call(document.querySelectorAll('a[data-lx-floor]')).forEach(function (a) {
    a.addEventListener('click', function () {
      var y = topOf(a);
      var sp = spotAt(y);
      put('localStorage', K_LANG, LANG);
      put('localStorage', K_FROM, location.pathname + (sp ? '#' + sp.id : ''));
      // номер ссылки на этаж и её высота в окне — чтобы вернуть ту же строку на то же место
      var all = document.querySelectorAll('a[data-lx-floor]');
      put('localStorage', K_AT, JSON.stringify({ f: [].indexOf.call(all, a), d: Math.round(a.getBoundingClientRect().top) }));
    });
  });

  // ---- оглавление: плавный ход скрипта, адрес в строке без скачка ----
  [].slice.call(document.querySelectorAll('a[href^="#"][onclick]')).forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      try { history.pushState(null, '', a.getAttribute('href')); } catch (x) { }
    });
  });

  // ---- приход на страницу: поставить читателя на место, пока вёрстка дозревает ----
  var userMoved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
    window.addEventListener(ev, function () { userMoved = true; }, { passive: true, once: true });
  });

  function readJSON(store, k) { try { return JSON.parse(get(store, k) || 'null'); } catch (e) { return null; } }

  var hash = decodeURIComponent((location.hash || '').slice(1));
  var landing = null; // {el, d} — элемент и его сдвиг от верха окна

  function resolveHash() {
    if (!hash) return null;
    var el = document.getElementById(hash);
    if (el) return el;
    var i = ORDER.indexOf(hash);           // нет такого места — ближайшее раньше
    for (i = i - 1; i >= 0; i--) { el = document.getElementById(ORDER[i]); if (el) return el; }
    return null;
  }

  function navType() {
    try { var n = performance.getEntriesByType('navigation')[0]; return n ? n.type : ''; } catch (e) { return ''; }
  }

  function planLanding() {
    // «Назад» и перезагрузка: браузер сам возвращает место до пикселя — не мешаем.
    if (navType() === 'back_forward' || navType() === 'reload') { drop('sessionStorage', K_SPOT); return; }
    var el = resolveHash();
    if (!el) return;
    landing = { el: el, d: null };
    var spot = readJSON('sessionStorage', K_SPOT);
    var fromFloor = /\/floor(-test)?\//.test(document.referrer || '');
    var at = fromFloor && get('localStorage', K_FROM) === location.pathname + '#' + hash ? readJSON('localStorage', K_AT) : null;
    var pick = null;
    if (spot && spot.to === location.pathname && spot.id === hash && Date.now() - spot.t < 20000) pick = spot;
    drop('sessionStorage', K_SPOT);
    if (!pick && at && at.f >= 0) {
      var link = document.querySelectorAll('a[data-lx-floor]')[at.f];
      if (link && sectionAt(topOf(link)) && sectionAt(topOf(link)).el === el) {
        landing = { el: link, d: Math.max(at.d, headH() + 8), f: at.f };
      }
      return;
    }
    if (!pick || pick.k < 0) return;
    var s = sectionAt(topOf(el));
    if (!s || s.el !== el) return;
    var bl = blocks(s);
    if (bl.length !== pick.n || !bl[pick.k]) return;   // строение разошлось — остаёмся в начале раздела
    landing = { el: bl[pick.k], d: Math.max(pick.d, headH() + 8), k: pick.k };
  }

  function land() {
    if (!landing || userMoved) return;
    var y = landing.d == null
      ? topOf(landing.el) - (headH() + 18)
      : topOf(landing.el) - landing.d;
    window.scrollTo({ top: Math.max(0, Math.round(y)), left: 0, behavior: 'instant' });
  }

  function settle() {
    setHead();
    land();
    retarget();
  }

  function init() {
    put('localStorage', K_LANG, LANG);
    setHead();
    planLanding();
    settle();
    [120, 400, 900, 1600, 2600].forEach(function (ms) { setTimeout(settle, ms); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle);
    window.addEventListener('load', settle);
    labBar();
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { ticking = false; retarget(); });
  }, { passive: true });
  window.addEventListener('resize', function () { setHead(); retarget(); });
  window.addEventListener('hashchange', function () { setTimeout(retarget, 60); });

  // ---- полоска полигона: выбор «раздел» / «абзац» ----
  function labBar() {
    var bar = document.getElementById('lx-bar');
    if (!bar || bar.querySelector('.lx-mode')) return;
    var box = document.createElement('span');
    box.className = 'lx-mode';
    box.appendChild(document.createTextNode('· place: '));
    [['section', 'section'], ['para', 'paragraph']].forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = m[1]; b.setAttribute('data-mode', m[0]);
      b.addEventListener('click', function () {
        put('localStorage', K_MODE, m[0]);
        [].forEach.call(box.querySelectorAll('button'), function (x) {
          x.setAttribute('aria-pressed', String(x.getAttribute('data-mode') === m[0]));
        });
      });
      b.setAttribute('aria-pressed', String(mode() === m[0]));
      box.appendChild(b);
    });
    bar.appendChild(box);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // для проверки на полигоне (ничего не меняет на странице)
  window.__lx = { sectionAt: sectionAt, spotAt: spotAt, readingY: readingY, hereY: hereY, headH: headH,
    blocks: blocks, landing: function () { return landing; } };

  // ---- этаж: куда ведёт «назад к статье» ----
  function floor() {
    function go() {
      var a = document.querySelector('a[data-lx-back]');
      if (!a) return;
      var pattern = a.getAttribute('data-lx-pattern');
      var lang = get('localStorage', K_LANG);
      var from = get('localStorage', K_FROM);
      if (!lang || !/^(en|ru|ar)$/.test(lang)) return;           // ничего не помним — английская, как без скрипта
      var base = abs(pattern.replace('{lang}', lang)).pathname;
      var href = base;
      if (from && from.split('#')[0] === base) href = from;         // тот же язык — туда, откуда ушли
      a.setAttribute('href', href);
      a.textContent = '← Back to the article · ' + lang.toUpperCase();
      a.addEventListener('click', function (e) {
        // пришли прямо со статьи — шаг назад вернёт и место до пикселя
        var ref = document.referrer ? abs(document.referrer) : null;
        if (ref && ref.pathname === base && history.length > 1) { e.preventDefault(); history.back(); }
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})();
