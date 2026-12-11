#!/usr/bin/env python3
"""Полигон lx: сборка трёх копий статьи и двух страниц этажа.

Источники не меняются. Текст статьи не меняется: добавляются только
атрибуты id на заголовки, адреса ссылок, полоска полигона, блок стилей
lx-design, подключение lx.js и одна сноска A-14 (как в пробе b22) для
проверки возврата с этажа.

Запуск из корня сайта:  python3 lab/lx/build_lx.py
"""
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
LX = os.path.join(ROOT, 'lab', 'lx')

SRC = {
    'ru': os.path.join(ROOT, 'lab', 'r1', 'index.html'),
    'en': os.path.join(ROOT, 'lab', 'e1', 'index.html'),
    'ar': os.path.join(ROOT, 'ar', 'foresight.html'),
}

BAR = ('<div class="lab-bar" dir="ltr" id="lx-bar">polygon · <b>lx</b> · '
       'language switch to the same place</div>')

LX_CSS = r'''<style id="lx-design">
/* полигон lx: якоря встают под липкой шапкой; высота шапки уточняется скриптом */
:root{ --lx-head:62px; }
h2[id],h3[id],h4[id],p[id],div[id].hr-double,div[id].rbox{ scroll-margin-top:calc(var(--lx-head) + 18px) !important; }
/* сноска на этаж — вид пробы b22 */
sup.fl2{ font-family:'IBM Plex Mono',monospace; font-size:.58em; letter-spacing:.04em; margin-inline-start:.12em; line-height:0; }
sup.fl2 a{ color:var(--muted); border-bottom:none; white-space:nowrap; }
sup.fl2 a:hover{ color:var(--accent); }
.tags a.t{ color:inherit; border-bottom:none; }
@media(max-width:345px){ .tags{ gap:12px; } }
/* переключатель режима — только на полигоне, появляется со скриптом */
.lab-bar .lx-mode{ margin-inline-start:.8em; white-space:nowrap; }
.lab-bar .lx-mode button{ font:inherit; letter-spacing:inherit; text-transform:inherit; color:var(--muted); background:none; border:none; border-bottom:1px solid transparent; padding:0 .2em; cursor:pointer; }
.lab-bar .lx-mode button[aria-pressed="true"]{ color:var(--accent); border-bottom-color:var(--accent); }
</style>
'''


def sub1(pattern, repl, s, count=1, flags=0, label=''):
    """Replace exactly `count` matches; stop the build otherwise."""
    n = len(re.findall(pattern, s, flags))
    if n != count:
        sys.exit(f'[{label}] expected {count} match(es) for {pattern!r}, found {n}')
    return re.sub(pattern, repl, s, count=count, flags=flags)


def add_id_nth(s, start_marker, end_marker, tag_re, nth, new_id, label):
    """Put id on the nth (1-based) tag matching tag_re between two markers."""
    a = s.index(start_marker)
    b = s.index(end_marker, a) if end_marker else len(s)
    seg = s[a:b]
    if tag_re.endswith('">'):
        tag_re = tag_re[:-1] + '(?: id="[^"]*")?>'
    ms = list(re.finditer(tag_re, seg))
    if len(ms) < nth:
        sys.exit(f'[{label}] only {len(ms)} matches of {tag_re!r}, need {nth}')
    m = ms[nth - 1]
    tag = m.group(0)
    if ' id=' in tag:
        sys.exit(f'[{label}] tag already has id: {tag}')
    new = tag[:-1] + f' id="{new_id}">' if tag.endswith('>') else sys.exit('bad tag')
    pos = a + m.start()
    return s[:pos] + new + s[pos + len(tag):]


def common_anchors(s, lang):
    L = f'anchors-{lang}'
    s = add_id_nth(s, 'id="s1"', 'id="s2"', r'<h3 class="sub">', 1, 's1a', L)
    s = add_id_nth(s, 'id="s4"', 'id="s5"', r'<h3 class="step">', 1, 's4a', L)
    s = add_id_nth(s, 'id="s4"', 'id="s5"', r'<h3 class="step">', 2, 's4b', L)
    # подход А: A1, A2, «Функция выживания», A3 — по порядку, не по словам
    s = add_id_nth(s, 'id="team-a"', 'id="team-b"', r'<h3 class="mh">', 1, 'a1', L)
    s = add_id_nth(s, 'id="team-a"', 'id="team-b"', r'<h3 class="mh">', 2, 'a2', L)
    s = add_id_nth(s, 'id="team-a"', 'id="team-b"', r'<h3 class="mh">', 3, 'a2s', L)
    s = add_id_nth(s, 'id="team-a"', 'id="team-b"', r'<h3 class="mh">', 4, 'a3', L)
    s = add_id_nth(s, 'id="team-a"', 'id="team-b"', r'<h3 class="mh center"[^>]*>', 1, 'a-sum', L)
    return s


def build_article(lang):
    s = open(SRC[lang], encoding='utf-8').read()
    L = f'build-{lang}'

    # ---- пути под глубину lab/lx/<lang>/ ----
    if lang in ('ru', 'en'):
        s = s.replace('href="../../', 'href="../../../').replace('src="../../', 'src="../../../')
        if lang == 'ru':
            s = s.replace('url(fonts/', 'url(../../r1/fonts/').replace('href="fonts/', 'href="../../r1/fonts/')
        if lang == 'en':
            s = s.replace('href="index.html"', 'href="../../../en/index.html"')
    else:
        s = s.replace('href="../', 'href="../../../').replace('src="../', 'src="../../../')
        s = s.replace('href="index.html"', 'href="../../../ar/index.html"')

    # ---- noindex ----
    if 'name="robots"' not in s:
        s = sub1(r'(<meta charset="utf-8">)', r'\1\n<meta name="robots" content="noindex, nofollow">', s, label=L)

    # ---- полоска полигона ----
    s = re.sub(r'<div class="lab-bar">.*?</div>\n', '', s, count=1)
    if lang == 'ar':
        # в живой арабской стиля полоски нет — берём тот же, что в русской и английской
        s = sub1(r'</head>', '<style>.lab-bar{ font-family:\'IBM Plex Mono\',monospace; font-size:11px; letter-spacing:.16em; '
                 'text-transform:uppercase; color:var(--muted); background:var(--panel); border-bottom:1px solid var(--hair); '
                 'padding:7px 22px; text-align:center; } .lab-bar b{ color:var(--accent); }</style>\n</head>', s, label=L)
    s = sub1(r'<body>\n', '<body>\n' + BAR + '\n', s, label=L)

    # ---- стили и скрипт полигона ----
    s = sub1(r'</head>', LX_CSS + '<script defer src="../lx.js"></script>\n</head>', s, label=L)
    s = sub1(r'<html ', '<html data-lx="article" ', s, label=L)

    # ---- переключатель языков: ссылки на соседние копии ----
    def lang_link(code, on):
        attrs = f'href="../{code}/index.html" hreflang="{code}" lang="{code}" data-lx-lang="{code}"'
        if on:
            attrs += ' class="on" aria-current="true"'
        return f'<a {attrs}>{code.upper()}</a>'
    links = ''.join(lang_link(c, c == lang) for c in ('en', 'ru', 'ar'))
    s = sub1(r'(<nav class="lang"[^>]*>\s*)(<a .*?)(\s*</nav>)',lambda m: m.group(1) + links + m.group(3),
             s, flags=re.S, label=L)

    # ---- оглавление и «Подход А / Б»: настоящие адреса, чтобы работало и без скрипта ----
    s, n = re.subn(r'<a onclick="navTo\(\'([a-z0-9-]+)\'\)"', r'<a href="#\1" onclick="navTo(\'\1\')"', s)
    if n != 7:
        sys.exit(f'[{L}] expected 7 navTo links, got {n}')

    # ---- вход на этаж под заглавием ----
    if lang == 'ar':
        s = sub1(r'(<span class="t" data-target="#mathmodel">math.model</span>)(</div>)',
                 r'\1<a class="t" href="../floor/" data-lx-floor>tech.floor</a>\2', s, label=L)
    else:
        s = sub1(r'<a class="t" href="\.\./\.\./\.\./floor-test/">tech.floor</a>',
                 '<a class="t" href="../floor/" data-lx-floor>tech.floor</a>', s, label=L)

    # ---- якоря ----
    s = common_anchors(s, lang)
    if lang in ('ru', 'en'):
        s = add_id_nth(s, 'id="b-zone"', '<!-- /b-zone -->', r'<h3 class="mh">', 1, 'b1', L)
        s = add_id_nth(s, 'id="b-zone"', '<!-- /b-zone -->', r'<h3 class="mh">', 2, 'b2', L)
        s = add_id_nth(s, 'id="b-zone"', '<!-- /b-zone -->', r'<h3 class="mh">', 3, 'b3', L)
        s = add_id_nth(s, '<!-- /b-zone -->', 'class="cart"', r'<p class="kicker">', 1, 'kt', L)
        s = add_id_nth(s, 'id="t-zone"', '<!-- /t-zone -->', r'<div class="rbox">', 1, 'end', L)
    else:
        # старое строение арабского раздела Б: девять кусков под заголовками h3.
        # По карте пересборки 124р: кусок 1 → Б1; куски 2–5 → Б2; кусок 6 → Б3; куски 7–10 → конец.
        s = add_id_nth(s, 'id="mm-bravo"', '<hr class="hairline"', r'<h3 class="mh">', 1, 'b1', L)
        s = add_id_nth(s, 'id="mm-bravo"', '<hr class="hairline"', r'<h3 class="mh">', 2, 'b2', L)
        s = add_id_nth(s, 'id="mm-bravo"', '<hr class="hairline"', r'<h3 class="mh">', 6, 'b3', L)
        s = add_id_nth(s, 'id="mm-bravo"', '<hr class="hairline"', r'<h3 class="mh">', 7, 'end', L)

    # ---- одна сноска на этаж (вид b22) для проверки возврата ----
    fn = '<sup class="fn fl2"><a href="../floor/positions-a2.html#A-14" data-lx-floor>A-14</a></sup>'
    phrase = {'ru': '(критерий Вальда).', 'en': "(Wald's criterion).", 'ar': '(مبرهنة فون نيومان).'}[lang]
    s = sub1(re.escape(phrase), lambda m: m.group(0) + fn, s, label=L)

    # ---- заголовок вкладки ----
    s = sub1(r'<title>', '<title>lx · ', s, label=L)

    out = os.path.join(LX, lang, 'index.html')
    open(out, 'w', encoding='utf-8').write(s)
    print('wrote', os.path.relpath(out, ROOT))


FLOOR_COPIED = {'index.html', 'positions-a2.html'}


def build_floor(name):
    s = open(os.path.join(ROOT, 'floor-test', name), encoding='utf-8').read()
    L = f'floor-{name}'
    s = s.replace('href="../fonts.css"', 'href="../../../fonts.css"')
    s = s.replace('href="../index.html"', 'href="../../../index.html"')

    def fix(m):
        href = m.group(1)
        base = href.split('#')[0]
        if href.startswith(('http', 'mailto:', '#', '../')) or base in FLOOR_COPIED:
            return m.group(0)
        return f'href="../../../floor-test/{href}"'
    s = re.sub(r'href="([^"]+)"', fix, s)

    s = sub1(r'<html ', '<html data-lx="floor" ', s, label=L)
    s = sub1(r'</head>', '<style id="lx-design">nav.lx-back{ margin-top:14px; } nav.lx-back + nav{ margin-top:6px; }'
             ' nav.lx-back a{ border-bottom:none; }</style>\n<script defer src="../lx.js"></script>\n</head>', s, label=L)
    back = ('<nav class="lx-back"><a href="../en/index.html" data-lx-back data-lx-pattern="../{lang}/index.html">'
            '← Back to the article</a></nav>')
    s = sub1(r'(<div class="note">.*?</div>\n)', lambda m: m.group(1) + back + '\n', s, flags=re.S, label=L)
    s = sub1(r'(<div class="note">)', r'\1polygon lx copy · ', s, label=L)
    out = os.path.join(LX, 'floor', name)
    open(out, 'w', encoding='utf-8').write(s)
    print('wrote', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    for lg in ('ru', 'en', 'ar'):
        build_article(lg)
    for nm in sorted(FLOOR_COPIED):
        build_floor(nm)
