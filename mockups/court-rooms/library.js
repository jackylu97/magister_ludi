import { compendiumGroups, compendiumSections, DEFAULT_ENTRY, filterSections, guideMatch } from '../../src/ui/compendium';
import { splitDescriptor } from '../../src/ui/keywords';
import { yieldTextNodes } from '../../src/ui/yieldMark';
import { renderPamphletBody } from '../../src/ui/pamphlet';
import { leaderPortraitUrl } from '../../src/ui/leaderPortraits';
import { beliefPictureUrl } from '../../src/ui/beliefPictures';
import { greatPersonPaintingUrl } from '../../src/ui/greatPersonPaintings';
import { wonderPaintingUrl } from '../../src/ui/wonderPaintings';
import { unitBadgeUri } from '../../src/art/unitBadges';
import { charterIconPath } from '../../src/art/charterWorkIcons';
import { resourceMarkNode } from '../../src/ui/resourceMark';
import { cardDef, isOrderId, isDoctrineId } from '../../src/sim/statecraftData';
import { plateFor } from './orderPrints';
import { suitMarksNode } from '../../src/ui/suitFace';
import { readingDesk } from './readingDesk';
import proclamation from './proclamation.svg';
import { stamp } from './engravings';
import './library.css';

function el(tag, cls, text) {
  const item = document.createElement(tag);
  item.className = cls;
  if (text !== undefined) item.textContent = text;
  return item;
}

const stamps = {
  intro: 'education',
  concept: 'divination',
  unit: 'bronzePanoply',
  building: 'stonecraft',
  wonder: 'banking',
  project: 'mathematics',
  improvement: 'agriculture',
  resource: 'currency',
  tech: 'theAstrolabe',
  rule: 'theExaminationHall',
  order: 'theImperialPost',
  doctrine: 'letters',
  belief: 'theHighTemple',
  rite: 'theSecretFire',
  greatPerson: 'epicPoetry',
  triumph: 'militantOrders',
  bead: 'theShewStone',
  wager: 'theLongCount',
  leader: 'kingship',
  meter: 'horology',
  trade: 'sailing',
};

// Written entries don't have a game piece to illustrate them. Use a
// scene from the relevant part of the court as their frontispiece.
const scenes = {
  [DEFAULT_ENTRY]: wonderPaintingUrl('hangingGardens'),
  'intro:goal': wonderPaintingUrl('greatSphinx'),
  'intro:aTurn': beliefPictureUrl('starReaders'),
  'intro:readingTheSheet': beliefPictureUrl('theScriptoria'),
  'concept:proclamation': proclamation,
  'concept:religion': beliefPictureUrl('sacredFire'),
  'concept:foundingReligion': beliefPictureUrl('apostles'),
  'concept:trade': beliefPictureUrl('patronOfMerchants'),
  'concept:cities': wonderPaintingUrl('wallsOfUruk'),
  'concept:technology': wonderPaintingUrl('houseOfWisdom'),
  'concept:wonders': wonderPaintingUrl('greatLighthouse'),
  'concept:greatPeople': beliefPictureUrl('cultOfHeroes'),
  'concept:resources': beliefPictureUrl('theOpenKitchen'),
  'concept:combat': wonderPaintingUrl('terracottaArmy'),
  'concept:siege': wonderPaintingUrl('greatWall'),
  'concept:yields': beliefPictureUrl('harvestBlessing'),
};

function illumination(entry) {
  const id = entry.id.split(':')[1];
  const kind = entry.section;
  const landscape =
    scenes[entry.id] ?? (kind === 'wonder' || kind === 'building' ? wonderPaintingUrl(id) : null);
  const portrait = {
    leader: leaderPortraitUrl,
    greatPerson: greatPersonPaintingUrl,
    belief: beliefPictureUrl,
  }[kind]?.(id);
  const mark = entry.mark;
  if (landscape || portrait || mark?.kind === 'badge' || mark?.kind === 'charter') {
    const picture = el(
      'figure',
      landscape ? 'lib-landscape' : portrait ? 'lib-portrait' : 'lib-badge lib-stamp',
    );
    const image = document.createElement('img');
    image.alt = '';
    image.src =
      landscape || portrait || (mark.kind === 'badge' ? unitBadgeUri(mark.badge) : charterIconPath(mark.id));
    picture.append(image);
    return picture;
  }
  if ((kind === 'order' && isOrderId(id)) || (kind === 'doctrine' && isDoctrineId(id))) {
    const card = cardDef(id);
    const print = el('figure', 'lib-print');
    const ink = plateFor(id, card.decks[0], true, card.rarity);
    print.style.background = [
      ink.mark && ink.mark + ' center / contain no-repeat',
      ink.land + ' center / cover',
    ]
      .filter(Boolean)
      .join(',');
    if (!ink.mark && mark?.kind === 'suit') print.append(suitMarksNode(mark.face));
    return print;
  }
  const seal = el('div', 'lib-stamp');
  if (mark?.kind === 'resource') seal.append(resourceMarkNode(mark.resource));
  else if (mark?.kind === 'suit') {
    seal.className = 'lib-suit';
    seal.append(suitMarksNode(mark.face));
  } else seal.style.setProperty('--stamp', stamp(kind === 'tech' && !entry.written ? id : stamps[kind]));
  return seal;
}

// Keep chapter order for references, but let Enter go straight to a named page.
function searchResults(sections, term) {
  const results = filterSections(sections, term);
  const title = term.toLowerCase();
  const exact = results.flatMap((s) => s.entries.filter((entry) => entry.name.toLowerCase() === title));
  const guide = guideMatch(term);
  const related = results.flatMap((s) => s.entries.filter((entry) => entry.id === guide && !exact.includes(entry)));
  if (!exact.length && !related.length) return results;
  return [
    ...(exact.length ? [{ name: 'Exact title', entries: exact }] : []),
    ...(related.length ? [{ name: 'Guide', entries: related }] : []),
    ...results.map((s) => ({ name: s.name, entries: s.entries.filter((entry) => !exact.includes(entry) && !related.includes(entry)) })),
  ];
}

export function compendium(root, { play, liveEntry }) {
  const sections = compendiumSections();
  const chapters = new Map(sections.map((s) => [s.id, s]));
  const pages = sections.flatMap((s) => s.entries);
  const byId = new Map(pages.map((entry, index) => [entry.id, index]));
  root.innerHTML = `
    <div class="lib-table">
      <a class="lib-close" aria-label="Close compendium" href="#research" data-back>
        <svg width="16" height="16" viewBox="0 0 18 18" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="m3 3 12 12M3 15 15 3"/>
        </svg>
      </a>
      <div class="lib-stack">
        <button class="lib-pull" aria-haspopup="dialog" aria-controls="lib-index">
          <svg width="17" height="15" viewBox="0 0 17 15" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M0 2H3M6 2H17M0 7.5H3M6 7.5H17M0 13H3M6 13H17"/>
          </svg>Index
        </button>
        <dialog id="lib-index" class="lib-index" aria-label="Compendium index">
          <div class="lib-index-head">
            <button class="lib-up">‹ Contents</button>
            <h3>Contents</h3>
            <button class="lib-dismiss" aria-label="Close index">×</button>
          </div>
          <label class="lib-search">
            <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" aria-hidden="true">
              <circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>
            </svg>
            <input type="search" aria-label="Search the Compendium" placeholder="Search the Compendium" autocomplete="off">
          </label>
          <select class="lib-jump" aria-label="Jump to group" hidden></select>
          <div class="lib-list"></div>
          <div class="lib-count" aria-live="polite"></div>
        </dialog>
        <section class="lib-leaf" aria-label="Open book">
          <div class="lib-head">
            <span>Compendium</span>
            <button class="lib-chapter" aria-haspopup="dialog"></button>
          </div>
          <article class="lib-pages">
            <div class="lib-plate"></div>
            <div class="lib-text" tabindex="0"></div>
          </article>
          <div class="lib-folio">
            <div>
              <button class="lib-prev" aria-label="Previous page"><i>‹</i><span></span></button>
              <button class="lib-back" aria-label="Previous selection">‹ Back</button>
            </div>
            <div>
              <button class="lib-more" aria-label="Continue reading" title="Continue reading" hidden>
                <svg width="16" height="10" viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M1 1.5 8 8l7-6.5"/>
                </svg>
              </button>
              <span class="lib-number"></span>
              <button class="lib-next" aria-label="Next page"><span></span><i>›</i></button>
            </div>
          </div>
        </section>
      </div>
    </div>`;
  const find = (s) => root.querySelector(s);
  const list = find('.lib-list'),
    input = find('input'),
    plate = find('.lib-plate'),
    article = find('.lib-text'),
    spread = find('.lib-pages');
  const render = readingDesk(find('.lib-leaf'));
  const drawer = find('.lib-index');
  const chapterLink = find('.lib-chapter');
  let chapter = null,
    current = 0;
  const trail = [];
  function button(label, page, open) {
    const b = el('button', 'lib-row');
    b.append(el('span', 'lib-name', label), el('i', 'lib-dots'), el('span', 'lib-number', page + 1));
    b.onclick = open;
    return b;
  }
  function browse(id = null) {
    input.value = '';
    chapter = id;
    if (!drawer.open) drawer.showModal();
    contents();
  }
  function contents() {
    const term = input.value.trim();
    const heading = term ? 'Search' : chapter ? chapters.get(chapter).name : 'Contents';
    find('.lib-index-head h3').textContent = heading;
    find('.lib-up').hidden = !chapter && !term;
    const top = !term && !chapter;
    list.classList.toggle('lib-chapters', top);
    list.replaceChildren();
    const jump = find('.lib-jump');
    jump.replaceChildren(new Option('Jump to group…', ''));
    if (chapter && !term) {
      for (const { name } of compendiumGroups(chapters.get(chapter))) jump.add(new Option(name, name));
    }
    jump.hidden = jump.length < 2;
    jump.onchange = () => {
      const item = [...list.querySelectorAll('.lib-group')].find((h) => h.textContent === jump.value);
      if (item) item.scrollIntoView({ block: 'start' });
      jump.value = '';
    };
    let count = 0;
    if (top) {
      for (const { id, name, entries } of sections) {
        const first = byId.get(entries[0].id);
        const row = button(name, first, () => browse(id));
        row.style.setProperty('--stamp', stamp(stamps[id]));
        row.dataset.section = id;
        list.append(row);
      }
    } else {
      const results = term ? searchResults(sections, term) : [chapters.get(chapter)];
      for (const s of results) {
        if (!s.entries.length) continue;
        if (term) list.append(el('h4', 'lib-group', s.name));
        let group;
        for (const entry of s.entries) {
          if (entry.group && group !== entry.group) list.append(el('h4', 'lib-group', entry.group));
          group = entry.group;
          const i = byId.get(entry.id);
          const row = button(entry.name, i, () => visit(i));
          row.dataset.page = i;
          list.append(row);
          count++;
        }
      }
      if (!count) list.append(el('p', 'lib-empty', 'No entries found. Try a different name.'));
    }
    find('.lib-count').textContent = top
      ? sections.length + ' chapters · ' + pages.length + ' pages'
      : count + (term ? (count === 1 ? ' result' : ' results') : count === 1 ? ' entry' : ' entries');
    list.scrollTop = 0;
    markCurrent(!term);
  }
  function markCurrent(scroll) {
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const selected = list.querySelector(
      '[data-page="' + current + '"], [data-section="' + pages[current].section + '"]',
    );
    if (!selected) return;
    selected.setAttribute('aria-current', 'page');
    if (scroll) selected.scrollIntoView({ block: 'nearest' });
  }
  // Terms are real local links. Readers can also open a second copy of a
  // page without losing their place.
  function address(id) {
    const url = new URL(location.href);
    url.hash = 'compendium';
    url.searchParams.set('entry', id);
    return url;
  }
  function words(host, value) {
    for (const part of splitDescriptor(value)) {
      if (part.kind === 'text') host.append(yieldTextNodes(part.text));
      else if (byId.has(part.ref)) {
        const link = el('a', 'lib-link', part.name);
        link.href = address(part.ref);
        link.onclick = (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          play();
          visit(byId.get(part.ref));
        };
        host.append(link);
      } else host.append(part.name);
    }
    return host;
  }
  const more = find('.lib-more');
  let scrollPage, opening;
  function showContinuation() {
    if (!scrollPage) return;
    more.hidden = scrollPage.scrollHeight - scrollPage.scrollTop <= scrollPage.clientHeight + 2;
  }
  function fitPages() {
    if (!spread.clientHeight) return;
    const single = getComputedStyle(spread).display === 'block';
    scrollPage = single ? spread : article;
    spread.tabIndex = single ? 0 : -1;
    article.tabIndex = single ? -1 : 0;
    // Only bring a whole paragraph across the gutter. Keep one scroll
    // surface even when the type or the dimensions of the book change.
    if (opening) {
      plate.classList.add('has-lead');
      plate.append(opening);
      if (single || plate.scrollHeight > plate.clientHeight + 1) {
        plate.classList.remove('has-lead');
        article.querySelector('.lib-prose').prepend(opening);
      }
    }
    showContinuation();
  }
  more.onclick = () => {
    scrollPage.focus({ preventScroll: true });
    scrollPage.scrollBy({
      top: scrollPage.clientHeight * 0.85,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  for (const page of [article, spread]) page.addEventListener('scroll', showContinuation);
  new ResizeObserver(fitPages).observe(spread);
  const pamphletSize = new ResizeObserver(showContinuation);
  document.fonts.ready.then(fitPages);
  function visit(index, remember = true) {
    if (!pages[index]) return;
    if (remember && index !== current) trail.push(current);
    current = index;
    const entry = pages[index];
    const fromIndex = drawer.open;
    drawer.close();
    if (!liveEntry) history.replaceState(null, '', address(entry.id));
    find('.lib-back').hidden = !trail.length;
    chapterLink.textContent = chapters.get(entry.section).name;
    spread.setAttribute('aria-label', entry.name);
    const picture = el('div', 'lib-illumination');
    picture.append(illumination(entry));
    plate.replaceChildren(picture, el('h3', '', entry.name), el('p', 'lib-eyebrow', entry.eyebrow));
    pamphletSize.disconnect();
    article.replaceChildren();
    plate.classList.remove('has-lead');
    opening = null;
    if (entry.rows.length) {
      const facts = el('dl', 'lib-facts');
      for (const { label, figures } of entry.rows) {
        facts.append(el('dt', '', label), words(el('dd', ''), figures));
      }
      article.append(facts);
    }
    if (entry.pamphlet) {
      const pamphlet = article.appendChild(el('div', 'cmp-pamphlet'));
      renderPamphletBody(pamphlet);
      pamphletSize.observe(pamphlet);
    } else {
      const prose = el(entry.written ? 'div' : 'ul', entry.written ? 'lib-prose' : 'lib-clauses');
      for (const clause of entry.clauses) {
        const cls =
          clause.note && clause.text.endsWith(':')
            ? 'lib-subtitle'
            : clause.standing
              ? 'standing'
              : clause.deferred || clause.note
                ? 'note'
                : '';
        // Several reference shelves already start each section with a short
        // label. Lift it into a heading without changing the indexed wording.
        const prefix = entry.written && prose.childElementCount && !clause.heading
          ? clause.text.match(/^([A-Z][a-zA-Z ]{1,32}): (.+)$/)
          : null;
        const heading = clause.heading ?? prefix?.[1];
        if (heading) prose.append(el('h4', '', heading));
        const body = prefix ? prefix[2][0].toUpperCase() + prefix[2].slice(1) : clause.text;
        prose.append(words(el(entry.written ? 'p' : 'li', cls), body));
      }
      article.append(prose);
      if (entry.written && entry.clauses.length > 1 && prose.textContent.length > 580) {
        opening = prose.firstElementChild;
      }
    }
    if (entry.flavor) {
      article.append(el('blockquote', 'lib-flavor', entry.flavor));
    }
    spread.scrollTop = plate.scrollTop = article.scrollTop = 0;
    find('.lib-folio .lib-number').textContent = index + 1;
    for (const [sel, delta] of [
      ['.lib-prev', -1],
      ['.lib-next', 1],
    ]) {
      const b = find(sel);
      b.disabled = !pages[index + delta];
      b.title = pages[index + delta]?.name ?? '';
      b.querySelector('span').textContent = b.title;
    }
    fitPages();
    if (fromIndex || document.activeElement === document.body) scrollPage?.focus({ preventScroll: true });
  }
  find('.lib-pull').onclick = () => browse();
  find('.lib-dismiss').onclick = () => drawer.close();
  drawer.onclick = (e) => {
    if (e.target !== drawer) return;
    const bounds = drawer.getBoundingClientRect();
    if (
      e.clientX < bounds.left ||
      e.clientX > bounds.right ||
      e.clientY < bounds.top ||
      e.clientY > bounds.bottom
    )
      drawer.close();
  };
  find('.lib-up').onclick = () => browse();
  chapterLink.onclick = () => browse(pages[current].section);
  find('.lib-back').onclick = () => visit(trail.pop(), false);
  find('.lib-prev').onclick = () => visit(current - 1);
  find('.lib-next').onclick = () => visit(current + 1);
  input.oninput = contents;
  input.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    list.querySelector('[data-page]')?.click();
  };
  window.addEventListener('keydown', (e) => {
    if (
      root.hidden ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target === input ||
      e.target.tagName === 'SELECT'
    )
      return;
    if (e.key === '/') {
      e.preventDefault();
      if (!drawer.open) browse();
      input.focus();
    }
    if (drawer.open) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      visit(current + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  return {
    show() {
      const params = new URLSearchParams(location.search);
      const entry = liveEntry ? liveEntry() : params.get('entry');
      find('.lib-close').href = params.get('from') === 'leader' ? '#leader' : '#research';
      current = byId.get(entry) ?? byId.get(DEFAULT_ENTRY);
      trail.length = 0;
      visit(current, false);
    },
    hide() {
      drawer.close();
      if(liveEntry) return;
      const url = new URL(location.href);
      url.searchParams.delete('entry');
      url.searchParams.delete('from');
      history.replaceState(null, '', url);
    },
    render,
    isStill: () => true,
  };
}
