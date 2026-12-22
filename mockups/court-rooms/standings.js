import { frescoPaint } from '../hermes-table/fresco';
import { T } from '../court-of-seven/studio';
import { courtLeaders, recordedTurns, restoreRoom } from './checkpoint';
import { victoryPage } from '../../src/ui/victoryScreen';
import { bindObjectHover } from '../../src/ui/objectHover';
import { leaderDef } from '../../src/sim/leaderData';
import { leaderPortraitUrl, leaderPortraitFace } from '../../src/ui/leaderPortraits';
import { heraldryFor, heraldryMarkDataUri } from '../../src/art/heraldryMarks';
import { leaderBannerInk } from '../../src/art/leaderBanners';
import { hall } from './standards';
import { gallery } from './imperialGallery';
import { comparison } from './comparison';
import './standings.css';

async function image(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// The recording has numbered seats. Dress each seat once, without changing
// its abilities or awarding points for the chosen leader.
async function court() {
  const [positions, identities] = await Promise.all([
    recordedTurns('six'),
    Promise.all(
      courtLeaders.map(async (id, playerId) => {
        const {
          name,
          colors: { primary, secondary },
        } = leaderDef(id);
        const ink = leaderBannerInk(id, primary, secondary);
        const [portrait, arms] = await Promise.all([
          image(leaderPortraitUrl(id)),
          image(heraldryMarkDataUri(heraldryFor(playerId, undefined, id), ink)),
        ]);
        return { id, name, primary, secondary, arms, portrait, face: leaderPortraitFace(id) };
      }),
    ),
  ]);
  const pages = new Map();
  return {
    turns: [...positions.keys()],
    at(turn) {
      if (!pages.has(turn)) {
        const page = victoryPage(restoreRoom(positions.get(turn)), 0);
        for (const c of page.columns) Object.assign(c, identities[c.playerId], { score: c.total });
        pages.set(turn, page);
        positions.delete(turn);
      }
      return pages.get(turn);
    },
  };
}
const mix = T.MathUtils.lerp;
const smooth = (t) => t * t * (3 - 2 * t);
export function standings({ $, play, draw, live }) {
  const root = $('#standings'),
    pan = $('#st-pan'),
    strip = pan.firstElementChild;
  const status = $('#st-loading'),
    hint = $('#st-hint'),
    turn = $('#st-turn');
  const choices = [...root.querySelectorAll('button[data-study]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const camera = new T.PerspectiveCamera(30, 1, 0.15, 100);
  const paint = new URLSearchParams(location.search).get('paint') === 'original' ? null : frescoPaint();
  const rooms = {},
    point = new T.Vector3();
  let data,
    page,
    loading,
    width,
    active,
    chosen = null,
    over = null,
    lastSeat = 0;
  let elapsed = 0,
    eyes = 0,
    aim = 0,
    time = 0,
    dt = 0,
    progress = 0;
  const board = comparison($('#st-compare'), camera, play, focus, draw, paint);
  // Web fonts can arrive after the portraits. Re-ink only the hanging plaques.
  document.fonts.addEventListener('loadingdone', () => {
    if (!rooms.hall) return;
    rooms.hall.change(page.columns);
    draw();
  });
  function focus(id) {
    if(!page)return;
    if (active !== 'scores') changeView('scores');
    chosen = lastSeat = id;
    board.read(page, id);
    draw();
  }
  function changeView(view) {
    active = view;
    if (view !== 'scores') {
      chosen = null;
      board.reset();
    }
    root.dataset.study = view;
    for (const b of choices) b.setAttribute('aria-pressed', String(b.dataset.study === view));
    pan.inert = view === 'scores';
    turn.hidden = view === 'gallery';
    hover(null);
    draw();
  }
  function returnToHall() {
    changeView('hall');
    const button = strip.querySelector('[data-id="' + lastSeat + '"]');
    if (button) {
      button.focus({ preventScroll: true });
      if (width > innerWidth)
        pan.scrollLeft =
          (width * (page.columns.findIndex((s) => s.playerId === lastSeat) + 0.5)) / page.columns.length - innerWidth / 2;
    }
    play();
  }
  function comparisonLine(seat) {
    const best = seat.parts.reduce((a, b) => (a.value >= b.value ? a : b));
    const rival = seat.you ? page.columns.find((c) => !c.you) : page.columns.find((c) => c.you);
    const strongest = best.name + '  +' + best.value;
    if (!rival) return strongest;
    const gap = seat.total - rival.total;
    const lead =
      gap === 0
        ? 'Level with ' + (seat.you ? rival.name : 'you')
        : Math.abs(gap) + (gap > 0 ? ' ahead of ' : ' behind ') + (seat.you ? rival.name : 'you');
    return lead + '   ·   ' + strongest;
  }
  function hover(id) {
    over = id;
    if (reduced.matches) draw();
    hint.hidden = active !== 'hall' || !page || (!!live && id !== null);
    if (hint.hidden) return;
    if (id === null) {
      hint.textContent = 'Choose a standard to compare scores';
      return;
    }
    const seat = page.columns.find((c) => c.playerId === id);
    const label = document.createElement('strong');
    label.textContent = seat.name;
    hint.replaceChildren(label, '   ·   ' + comparisonLine(seat));
  }
  function readTurn(n) {
    page = data.at(n);
    turn.value = String(n);
    rooms.hall?.change(page.columns);
    const controls = page.columns.map((seat) => {
      const id = seat.playerId;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = id;
      b.ariaLabel =
        seat.rank +
        1 +
        '. ' +
        seat.name +
        (seat.you ? ' (you)' : '') +
        ', ' +
        seat.total +
        ' points. Compare scores';
      b.onpointerenter = (e) => {
        if (e.pointerType !== 'touch' && chosen === null) hover(id);
      };
      b.onpointerleave = b.onblur = () => {
        if (over === id) hover(null);
      };
      b.onfocus = () => {
        if (b.matches(':focus-visible')) hover(id);
      };
      if (live) {
        bindObjectHover(b, 'Standings', seat.name, (body) => body.append(comparisonLine(seat)));
      }
      b.onclick = () => {
        focus(id);
        board.focusRow();
        play();
      };
      return b;
    });
    strip.replaceChildren(...controls);
    hover(null);
    if (chosen !== null) board.read(page, chosen);
    draw();
  }
  function resize() {
    width = Math.round(Math.max(innerWidth, innerHeight * 1.33 * Math.max(1,(page?.columns.length??6)/6), Math.min(1000, innerHeight * 1.74)));
    strip.style.width = width + 'px';
    board.resize();
  }
  function key(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target === turn || !page) return;
    if (e.key === 'Escape') {
      if (chosen !== null) returnToHall();
      else if (live) return;
      else location.hash = 'faith';
    } else if (chosen !== null) {
      if (!board.key(e.key)) return;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const buttons = [...strip.children];
      const i = buttons.indexOf(document.activeElement);
      const next = i < 0 ? 0 : (i + (e.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
      buttons[next]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else return;
    e.preventDefault();
  }
  turn.onchange = () => {
    readTurn(Number(turn.value));
    play();
    turn.blur();
  };
  for (const b of choices)
    b.onclick = () => {
      if (!page || active === b.dataset.study) return;
      if (b.dataset.study === 'hall') returnToHall();
      else {
        focus(lastSeat);
        play();
      }
    };
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') aim = (2 * e.clientX) / innerWidth - 1;
  });
  root.addEventListener('click', (e) => {
    if (chosen !== null && e.target === root) returnToHall();
  });
  pan.addEventListener('scroll', draw);
  return {
    ownsCanvas: true,
    canvasLabel: 'Standings of the six empires',
    subtitle: '',
    async show() {
      if(live){
        elapsed=progress=0;
        status.hidden=false;
        board.hide();
        changeView('hall');
        lastSeat=live.seat();
        resize();
        const state=live.state();
        const next=victoryPage(state,lastSeat);
        const cast=next.columns.map(c=>state.players[c.playerId].leader).join('/');
        const stamp=loading={};
        await Promise.all(next.columns.map(async c=>{
          const p=state.players[c.playerId];
          const id=p.leader;
          const {primary,secondary}=id ? leaderDef(id).colors : {primary:p.color,secondary:p.secondary ?? '#eec673'};
          const mark=heraldryMarkDataUri(heraldryFor(c.playerId,p.charge,id),id?leaderBannerInk(id,primary,secondary):secondary);
          const [portrait,arms]=await Promise.all([image(id?leaderPortraitUrl(id):mark).catch(()=>image(mark)),image(mark)]);
          Object.assign(c,{id,name:id?leaderDef(id).name:p.name,primary,secondary,arms,portrait,face:id?leaderPortraitFace(id):{x:.5,y:.5},score:c.total});
        }));
        if(loading!==stamp||root.hidden)return;
        if(rooms.cast!==cast){rooms.hall=null;rooms.cast=cast}
        data={at:()=>next};
        readTurn(next.turn);resize();
        if(live.scores()) focus(lastSeat);
        window.addEventListener('keydown',key);
        return;
      }
      const q = new URL(location.href).searchParams;
      elapsed = progress = 0;
      board.hide();
      status.hidden = false;
      changeView(q.get('setting') === 'gallery' ? 'gallery' : 'hall');
      try {
        loading ??= court();
        data = await loading;
        turn.replaceChildren(...data.turns.map((t) => new Option('Turn ' + t, t)));
        const n = Number(q.get('turn'));
        readTurn(active === 'hall' && data.turns.includes(n) ? n : 81);
        if (root.hidden) return;
        window.addEventListener('keydown', key);
        if (q.get('setting') === 'scores') focus(0);
      } catch (e) {
        status.textContent = 'Could not load the standings. ' + e.message;
        loading = null;
        console.error(e);
      }
    },
    hide() {
      if(live)loading=null;
      window.removeEventListener('keydown', key);
      board.hide();
    },
    resize,
    update(t, delta) {
      time = t;
      dt = delta;
      elapsed = reduced.matches ? 1 : Math.min(1, elapsed + dt * 1.45);
      eyes = reduced.matches ? 0 : mix(eyes, aim, 1 - Math.exp(-dt * 4.5));
      const target = Number(chosen !== null);
      progress = reduced.matches ? target : T.MathUtils.clamp(progress + (target ? 1 : -1) * dt * 1.63, 0, 1);
    },
    isStill: () => !page || (active === 'gallery' && elapsed === 1 && Math.abs(eyes - aim) < 0.001),
    afterRender(renderer) {
      if (!page) return;
      const old = active === 'gallery',
        rows = page.columns;
      const room = old ? (rooms.gallery ??= gallery(rows)) : (rooms.hall ??= hall(rows, renderer, paint));
      const open = smooth(progress);
      const opening = (1 - elapsed) ** 3;
      const w = mix(width, innerWidth, open);
      const scroll = pan.scrollLeft;
      const aspect = w / innerHeight;
      const span = mix(Math.max(room.height, room.width / aspect), 11.15, open);
      camera.fov = (2 * Math.atan(span / (room.distance * 2)) * 180) / Math.PI;
      camera.setViewOffset(w, innerHeight, scroll * (1 - open), 0, innerWidth, innerHeight);
      camera.position.set(
        0.68 * eyes * (1 - 0.89 * open),
        room.eye + opening * 0.61,
        room.distance + opening * 1.55,
      );
      camera.lookAt(0, room.center + 0.14 * opening, 0);
      if (!old) {
        const hero = ((board.center - innerWidth * 0.5) / innerHeight) * span;
        room.move({ time, dt, still: reduced.matches, over, chosen, open, hero });
        board.move(room.scene, open, dt, reduced.matches);
        room.render(camera);
      } else renderer.render(room.scene, camera);
      // Transparent keyboard targets follow the moving objects in screen space.
      if (progress === 0) {
        const markers = old ? null : room.markers(rows);
        const hit = Math.round(old ? width / 6 : (innerHeight * 2.92) / span);
        const top = (old ? 0.13 : 0.5 - 4.01 / span) * 100 + '%';
        const height = (old ? 0.77 : 7.45 / span) * 100 + '%';
        for (const [i, b] of [...strip.children].entries()) {
          const cx = old
            ? (width * (i + 0.5)) / 6
            : (point.copy(markers[i]).project(camera).x + 1) * 0.5 * innerWidth + scroll;
          if (b.style.top !== top) b.style.top = top;
          if (b.style.height !== height) b.style.height = height;
          const left = Math.round(cx) + 'px';
          if (b.style.left !== left) b.style.left = left;
          if (b.style.width !== hit + 'px') b.style.width = hit + 'px';
        }
      }
      if (!status.hidden) status.hidden = true;
    },
  };
}
