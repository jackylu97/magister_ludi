import { glow, rand } from '../court-of-seven/studio';
import { LIVE_GREAT_PERSON_IDS, greatPersonDef, FAMILIES } from '../../src/sim/greatPeopleData';
import { greatPersonPaintingUrl } from '../../src/ui/greatPersonPaintings';
import { splitDescriptor } from '../../src/ui/keywords';
import { greatPersonCard } from '../../src/ui/greatPersonFace';
import { panel, text, wrap, rhombus, brass, ink, paper, serif, mono, cinnabar } from './print';
import { cabinet } from './cabinet';
import { tarot } from './tarot';
function inscription(print, card, legacy) {
  print((p, w, h) => {
    p.scale(w / 600, h / 820);
    const grad = p.createRadialGradient(338, 334, 150, 310, 386, 540);
    grad.addColorStop(0, '#fff0c9');
    grad.addColorStop(1, '#d79c59');
    p.fillStyle = grad;
    p.fillRect(0, 0, 600, 820);
    p.fillStyle = '#864a1a22';
    for (let i = 0; i < 21000; i++) p.fillRect(rand() * 600, rand() * 820, 1 + rand() * 3, rand() * 3);
    p.strokeStyle = '#93492e';
    p.lineWidth = 3;
    p.strokeRect(17, 17, 566, 786);
    p.lineWidth = 1.5;
    p.strokeRect(26, 26, 548, 768);
    for (const x of [27, 573]) for (const y of [27, 793]) rhombus(p, x, y, 13, cinnabar);
    text(p, card.tierMark + '  ' + card.eyebrow.toUpperCase(), 300, 94, 33, cinnabar, mono);
    text(p, 'Legacy', 300, 182, 80, ink);
    p.fillStyle = cinnabar;
    for (const x of [100, 332]) p.fillRect(x, 247, 168, 3);
    rhombus(p, 300, 249, 12, cinnabar);
    const flavor = '“' + card.flavor.replace(/^[“"]|[”"]$/g, '') + '”';
    let size = 48,
      lines,
      quote;
    do {
      lines = wrap(p, legacy, size, 490);
      quote = card.flavor ? wrap(p, flavor, size * 0.81, 490) : [];
      if ((lines.length * 1.13 + quote.length * 0.95) * size < 414) break;
    } while (--size > 16);
    const qTop = 756 - quote.length * size * 0.95;
    const top = (304 + qTop - lines.length * size * 1.13) / 2;
    lines.forEach((l, i) =>
      text(p, l, 300, top + size * (0.44 + i * 1.13), size, ink, serif, 'center', 505),
    );
    if (quote.length) rhombus(p, 300, qTop - 27, 7, cinnabar);
    quote.forEach((l, i) =>
      text(p, l, 300, qTop + size * (0.56 + i * 0.95), size * 0.81, '#713127', serif, 'center', 500),
    );
  });
}
export function reliquary({ root, button, $, draw, play, read }) {
  const book = cabinet(root);
  const deck = tarot(root, book, button, draw, step);
  glow(root, 0, 1.15, 0.55, 3, 1.35, '#ffb446', 0.39);
  const nameplate = panel(root, 0, 0.48, 1.956, 2.625, 0.366);
  const first = {
    scholar: 'hypatia',
    artist: 'sappho',
    engineer: 'imhotep',
    merchant: 'hanno',
    general: 'sunTzu',
  };
  const choices = {},
    selected = {},
    tabs = {},
    select = $('#person');
  let family, card, legacy;
  function choose(id, sound = true, dir = 1) {
    if (sound) play();
    const current = greatPersonCard(id);
    card = current;
    family = card.family;
    selected[family] = id;
    for (const key of FAMILIES) tabs[key].setAttribute('aria-pressed', String(key === family));
    const ids = choices[family],
      index = ids.indexOf(id);
    deck.deal(
      card,
      [1, 2, 3].map((n) => greatPersonCard(ids[(index + n) % ids.length])),
      dir,
    );
    select.value = id;
    legacy =
      card.legacy
        .map((c) => {
          const text = splitDescriptor(c.text)
            .map((p) => (p.kind === 'text' ? p.text : p.name))
            .join('');
          return (
            (c.deferred ? 'Planned · ' : '') +
            text.replace(/^Forever:\s*/, '').replace(/^./, (s) => s.toUpperCase())
          );
        })
        .join('  •  ') || 'No permanent effect.';
    $('#inscription').textContent = card.name + ' · ' + card.eyebrow + ' — ' + legacy;
    inscription(book.page, card, legacy);
    nameplate((p, w, h) =>
      text(
        p,
        family.toUpperCase() + 'S  ·  ' + (index + 1) + ' / ' + ids.length,
        w / 2,
        h / 2,
        38,
        brass,
        mono,
        'center',
        w - 24,
      ),
    );
    draw();
  }
  function show(key, sound = true) {
    select.replaceChildren(...choices[key].map((id) => new Option(greatPersonDef(id).name, id)));
    choose(selected[key], sound);
  }
  for (const key of FAMILIES) {
    choices[key] = LIVE_GREAT_PERSON_IDS.filter((id) => greatPersonDef(id).family === key).sort((a, b) =>
      greatPersonDef(a).name.localeCompare(greatPersonDef(b).name),
    );
    selected[key] = choices[key].includes(first[key]) ? first[key] : choices[key][0];
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = key[0].toUpperCase() + key.slice(1);
    b.onclick = () => show(key);
    tabs[key] = b;
    $('#families').append(b);
  }
  function step(dir) {
    const ids = choices[family];
    choose(ids[(ids.indexOf(card.id) + ids.length + dir) % ids.length], true, dir);
  }
  select.onchange = () => choose(select.value);
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  button(book.wings[1], 1.705, 2.23, 0.22, 2.86, 3.87, 'Enlarge the inscription', () =>
    read(card.name, [
      card.tierMark + '  ' + card.eyebrow,
      legacy,
      card.flavor && '“' + card.flavor + '”',
      card.lineName,
    ]),
  );
  show('scholar', false);
  return {
    subtitle: LIVE_GREAT_PERSON_IDS.length + ' Great People',
    step,
    update(t, dt, progress) {
      book.wings.forEach(
        (leaf, i) => (leaf.rotation.y = (i === 0 ? 1 : -1) * (0.39 + 1.1 * (1 - progress))),
      );
      deck.move(t, dt);
    },
  };
}
