"""Build one HTML page from docs/card-design.md, for review in a browser.

The document stays the source. Run this again after you edit it:
    python3 scripts/card-design-page.py <output.html>
It reads only the Markdown that the document uses: headings, lists, tables,
quotes, rules, bold, italic, code and links.
"""
import html, re, sys

src = open('docs/card-design.md').read()


def inline(t):
    codes = []
    t = re.sub(r'`([^`]+)`', lambda m: codes.append(m[1]) or f'\0{len(codes)-1}\0', t)
    t = html.escape(t, quote=False)
    t = re.sub(r'\[([^\]]+)\]\((https?://(?:[^()\s]|\([^()]*\))+)\)', r'<a href="\2">\1</a>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'\*(\((?:ruled|proposed|the user)[^)]*\))\*',
               lambda m: f'<span class="{"p" if "proposed" in m[1] else "r"}">{m[1][1:-1]}</span>', t)
    t = re.sub(r'\*(.+?)\*', r'<em>\1</em>', t)
    return re.sub('\0(\\d+)\0', lambda m: f'<code>{html.escape(codes[int(m[1])])}</code>', t)


def slug(t):
    return 's-' + re.sub(r'[^a-z0-9]+', '-', re.sub(r'\*\(.*?\)\*', '', t).lower()).strip('-')


out, nav, L, i = [], [], src.split('\n'), 0
while i < len(L):
    l = L[i]
    if not l.strip() or l.strip() == '---':
        i += 1
    elif m := re.match(r'(#{1,3}) (.*)', l):
        n = len(m[1])
        if n > 1:
            out.append(f'<h{n} id="{slug(m[2])}">{inline(m[2])}</h{n}>')
        if n == 2:
            nav.append((slug(m[2]), re.sub(r'^\d+\. ', '', m[2])))
        i += 1
    elif l.startswith('|'):
        rows = []
        while i < len(L) and L[i].startswith('|'):
            rows.append([inline(c.strip()) for c in L[i].strip().strip('|').split('|')])
            i += 1
        head = ''.join(f'<th>{c}</th>' for c in rows[0])
        body = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows[2:])
        out.append(f'<table class="stack"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>')
    elif l.startswith('>'):
        q = []
        while i < len(L) and L[i].startswith('>'):
            q.append(L[i].lstrip('> ')); i += 1
        out.append(f'<blockquote>{inline(" ".join(q))}</blockquote>')
    elif re.match(r'(- |\d+\. )', l):
        tag = 'ul' if l.startswith('- ') else 'ol'
        items = []
        while i < len(L) and re.match(r'- ' if tag == 'ul' else r'\d+\. ', L[i]):
            t = re.sub(r'^(- |\d+\. )', '', L[i])
            box = t.startswith('[ ] ')
            items.append(f'<li{" class=box" if box else ""}>{inline(t[4:] if box else t)}</li>')
            i += 1
        out.append(f'<{tag}>{"".join(items)}</{tag}>')
    else:
        q = []
        while i < len(L) and L[i].strip() and not re.match(r'(#|\||>|- |\d+\. |---)', L[i]):
            q.append(L[i]); i += 1
        out.append(f'<p>{inline(" ".join(q))}</p>')

links = ''.join(f'<a href="#{a}">{html.escape(t)}</a>' for a, t in nav)


def card(title):
    parts = [('common', 60), ('uncommon', 30), ('rare', 10)]
    bars = ''.join(f'<div class="{c}" style="flex:{n}"><b>{n}%</b> {c}</div>' for c, n in parts)
    return f'<div class="card"><h3>{title}</h3><div class="mix">{bars}</div></div>'


hand = card('First card') + card('Second card') + card('Third card')

page = '''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Card design rules</title>
<meta name="claude:search" content="A game design document for the cards of a strategy game: the goal, the tests for one card, builds that compete, rarities, pool sizes, power, a checklist, open questions and sources. A long reading page in ink on parchment with a diagram of a three-card hand and a row of section links.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400..600&family=Instrument+Sans:ital,wght@0,400..700;1,400&family=IBM+Plex+Mono:wght@500&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#f7f2e1,#1e1b22);--band:light-dark(#e9e2cf,#2a2630);--ink:light-dark(#1d1a20,#f0e9d6);--soft:light-dark(#56505a,#bdb4a8);--rule:light-dark(#cfc6b0,#494350);--red:light-dark(#ab3d1e,#ee8a68);--blue:light-dark(#1c3f7a,#9dbcf0);--c:light-dark(#d8cfb6,#4a4452);--u:light-dark(#3f639f,#7fa3e0);--r:light-dark(#bd4729,#e98360);--on:light-dark(#fff,#17141a)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:72px}
body{margin:0;background:var(--bg);color:var(--ink);font:16.5px/1.55 "Instrument Sans",system-ui,sans-serif;overflow-x:clip}
header,nav,main{padding-inline:max(16px,calc((100vw - 980px)/2))}
header{background:var(--band);padding-block:clamp(28px,5vw,56px)}
h1,h2{font-family:Newsreader,Georgia,serif;font-weight:500;line-height:1.08;text-wrap:balance;margin:0}
h1{font-size:clamp(34px,6vw,52px)}header p{max-width:62ch;font-size:18px;margin:14px 0 0}
.hand{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:28px}
.card{background:var(--bg);border:1px solid var(--rule);border-radius:8px;padding:14px;box-shadow:0 10px 22px -14px #0007}
.card h3{margin:0 0 10px;font-size:16px}.mix{display:flex;flex-direction:column;height:230px;gap:3px}
.mix div{padding:4px 10px;border-radius:4px;font-size:14px;line-height:1.1;display:flex;align-items:center;gap:6px;min-height:24px}
.common{background:var(--c)}.uncommon{background:var(--u);color:var(--on)}.rare{background:var(--r);color:var(--on)}
.mix b{font-family:"IBM Plex Mono",monospace}
nav{display:flex;gap:6px 20px;overflow-x:auto;padding-block:4px;border-bottom:1px solid var(--rule);background:var(--bg);white-space:nowrap}
nav a{flex:none;color:var(--soft);text-decoration:none;font-size:14px;line-height:44px}nav a:hover{color:var(--red)}
main{padding-bottom:80px}h2{font-size:34px;margin:60px 0 14px;padding-top:18px;border-top:2px solid var(--ink)}
main h3{font-size:20px;line-height:1.25;margin:34px 0 8px}p,li{max-width:70ch}p{margin:10px 0}ul,ol{padding-left:24px;margin:10px 0}li{margin:5px 0}
.box{list-style:"\\2610\\00a0\\00a0"}a{color:var(--blue)}
table{width:100%;border-collapse:collapse;margin:16px 0;font-size:15px;line-height:1.45}
th{text-align:start;color:var(--soft);font-size:14px;font-weight:600;border-bottom:1.5px solid var(--ink);padding:6px 14px 6px 0;vertical-align:bottom}
td{border-bottom:1px solid var(--rule);padding:10px 14px 10px 0;vertical-align:top}
blockquote{margin:16px 0;padding:14px 18px;background:var(--band);border-radius:8px;max-width:74ch}
code{font:500 .85em "IBM Plex Mono",monospace;overflow-wrap:anywhere}
.r,.p{font-size:13px;font-weight:600;white-space:nowrap;font-family:"Instrument Sans",sans-serif}.r{color:var(--blue)}.p{color:var(--red)}
@media(min-width:900px){nav{position:sticky;top:0;z-index:1}}
@media(max-width:600px){.hand{gap:8px}.card{padding:10px 8px}.card h3{font-size:14px;min-height:2.5em}.mix div{padding:3px 5px;font-size:13px;flex-wrap:wrap;gap:0 4px;align-content:center;min-height:36px}
.stack thead{display:none}.stack tr{display:grid;padding-block:10px;border-bottom:1px solid var(--rule)}.stack td{display:flow-root;border:0;padding:3px 0 3px 8em}.stack td::before{content:attr(data-l);float:inline-start;width:7.5em;margin-inline-start:-8em;color:var(--soft);font-size:13px}.stack td:empty{display:none}}
</style></head><body>
<header><h1>Card design rules</h1>
<p>By the end of a game, your empire does one or two odd things very well, and everything else fairly well. Payoffs make the odd things. Plain commons do the rest.</p>
<p>Every card in a hand comes from one pool: your two decks, their shared cards and the cards of no deck. Each card has the same odds. This deal is agreed but not built.</p>
<div class="hand">HAND</div></header>
<nav aria-label="Sections">NAV</nav><main>BODY</main>
<script>{for(const t of document.querySelectorAll('.stack')){const h=[...t.tHead.rows[0].cells].map(c=>c.textContent);for(const r of t.tBodies[0].rows)[...r.cells].forEach((c,i)=>c.dataset.l=h[i]||'')}}</script>
</body></html>'''
open(sys.argv[1], 'w').write(page.replace('HAND', hand).replace('NAV', links).replace('BODY', '\n'.join(out)))
