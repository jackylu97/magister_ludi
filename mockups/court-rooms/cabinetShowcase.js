// One scissored pass on the table renderer. Keep only visible pieces mounted,
// including at the seam between two shelves during a scroll.
import { cedar, nameplate, niche } from './archiveScenes';
import { interior } from './interior';
import { T, anchor, bake } from '../court-of-seven/studio';
import { opaque } from '../hermes-table/paint';
import { makeFigure, makeStand } from './cabinetFigures';
import { cardLibrary, paperRatio, stockHeight } from './cabinetCards';
import { cardRoom } from './cabinetTable';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const templates = new Map();
function instance(spec) {
  if (!templates.has(spec)) templates.set(spec, spec === 'stand' ? makeStand() : makeFigure(spec));
  return templates.get(spec).clone();
}

// The same enamel, wood and pinned labels as the closed cabinet. Fit
// each part to the actual text so two-line names have room on the brass.
const linings = new Map();
function lining(index) {
  if (!linings.has(index)) {
    const template = new T.Group();
    const cloth = opaque(template, 0, 0, 0, 1, 1, niche(index));
    cloth.userData.ground = 'ENAMEL';
    opaque(template, 0, 0, 0, 1, 1, cedar());
    const plaque = anchor(template);
    nameplate(plaque, 0, 0, 2.4, 0.37);
    bake(plaque);
    interior(template);
    linings.set(index, template);
  }
  return linings.get(index).clone();
}

export function cabinetShowcase(root, draw) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera();
  camera.position.z = 16;
  const mounted = new Map();
  const clip = new T.Vector4();
  const viewport = new T.Vector4();
  const library = cardLibrary(draw);
  let layer, roll, slots, started, room;
  const u = 1 / 92;
  function mount(slot) {
    const frame = anchor(scene);
    const { plinth, piece } = slot.print
      ? library.get(slot)
      : { plinth: instance('stand'), piece: instance(slot.dataset.figure) };
    frame.add(plinth, piece);
    const bg = roll ? lining(+slot.parentElement.dataset.lining) : null;
    if (bg) scene.add(bg);
    const hero = slot.parentElement.classList.contains('cab-lead');
    const obj = {
      frame,
      plinth,
      piece,
      bg,
      label: slot.parentElement.querySelector('.syn-name'),
      hero,
      button: slot.parentElement,
      note: slot.querySelector('.cab-note'),
      k: 0,
    };
    mounted.set(slot, obj);
    return obj;
  }
  return (renderer, visible) => {
    const next = visible ? root.querySelector('[data-sculptures]') : null;
    if (next !== layer) {
      scene.clear();
      mounted.clear();
      layer = next;
      roll = layer?.querySelector('.cab-shelves');
      slots = layer?.querySelectorAll('[data-figure]');
      started = performance.now();
    }
    if (!layer) return;
    const area = (roll ?? layer).getBoundingClientRect();
    const table = layer.dataset.mode === 'links' && layer.hasAttribute('data-cards');
    if (table) {
      room ??= cardRoom(scene);
      room.arrange(area, Number(layer.dataset.synergies ?? 0), layer.querySelector('.cab-partner:hover'));
    }
    const now = performance.now();
    const width = innerWidth,
      height = innerHeight;
    Object.assign(camera, { left: 0, right: width * u, top: height * u, bottom: 0 });
    camera.updateProjectionMatrix();
    const t = reduced.matches ? 1 : Math.min(1, (now - started) / 640);
    let moving = t < 1;
    for (const slot of slots) {
      const rect = slot.getBoundingClientRect();
      const bounds = roll ? slot.parentElement.getBoundingClientRect() : rect;
      if (bounds.bottom < area.top || bounds.top > area.bottom || rect.width < 1 || rect.height < 1) {
        mounted.get(slot)?.frame.removeFromParent();
        mounted.get(slot)?.bg?.removeFromParent();
        mounted.delete(slot);
        continue;
      }
      const o = mounted.get(slot) ?? mount(slot);
      const { frame, piece, bg, hero, button } = o;
      const x = rect.left + rect.width * 0.5;
      if (bg) {
        const [enamel, wood, plate] = bg.children;
        const name = o.label.getBoundingClientRect();
        bg.position.set(x * u, (height - rect.bottom) * u, -6);
        enamel.scale.set((rect.width + 1) * u, (rect.height + 1) * u, 1);
        enamel.position.y = (rect.height * u) / 2;
        const apron = (bounds.bottom - rect.bottom) * u;
        wood.scale.set(enamel.scale.x, apron + u, 1);
        wood.position.set(0, -apron / 2, -0.01);
        plate.scale.set((name.width * u) / 2.4, (name.height * u) / 0.37, 1);
        plate.position.y = (rect.bottom - name.top - name.height / 2) * u;
      }
      const inspecting = button.matches(':is(:hover,:focus-visible)');
      const hot = !reduced.matches && inspecting ? 1 : 0;
      const d = hot - o.k;
      if (reduced.matches || Math.abs(d) < 0.006) o.k = hot;
      else {
        o.k += 0.216 * d;
        moving = true;
      }
      const delay = roll || hero ? 0 : 0.25 + 0.057 * Number(button.dataset.index);
      const arrival = 1 - Math.min(1, Math.max(0, (t - delay) / (1 - delay)));
      const ease = arrival ** 3;
      if (table) {
        room.seat(o, rect, area, ease, layer.departure);
        continue;
      }
      // Slide the print up as its caption opens. Its hit area stays fixed.
      const reveal = reduced.matches ? Number(inspecting) : o.k;
      const { note } = o;
      if (note && reveal) {
        const raised = (note.offsetHeight + 11) * reveal;
        rect.height = Math.max(0, rect.height - raised);
        frame.visible = rect.height > 46;
        if (!frame.visible) continue;
      } else frame.visible = true;
      if (slot.print) {
        const ratio = paperRatio(slot.print.form);
        const scale = Math.min(
          rect.width * (ratio >= 1 ? 0.855 / ratio : 0.932),
          (rect.height *
            (ratio >= 1 ? 0.77 : rect.width > rect.height * 1.36 ? 0.752 : 0.7) *
            (1 - 0.065 * reveal)) /
            stockHeight(slot.print.form),
        );
        const side = x < area.left + area.width / 2 ? 1 : -1;
        frame.scale.setScalar(scale * u);
        // A landscape print is often limited by width. Centre the portico
        // and its foot in the remaining opening, including during inspection.
        const lift =
          slot.print.form === 'wonder'
            ? (rect.height - scale * (stockHeight(slot.print.form) + 0.05)) / 2
            : scale * 0.109;
        frame.position.set(x * u, (height - rect.bottom + lift) * u, 0);
        frame.rotation.set(0.285, side * (ratio > 1 ? 0.152 : 0.264) * (1 - 0.83 * o.k), 0);
        piece.position.set(0, 0.112 + o.k * 0.047, 0.054 * ease);
        piece.rotation.x = -0.18 - ease * 0.5;
        continue;
      }
      const size = Math.min(rect.width * 0.816, rect.height * (roll ? 0.822 : 0.865));
      const y = rect.bottom - size * (roll ? 0.54 : 0.53);
      frame.position.set(x * u, (height - y) * u, 0);
      frame.scale.setScalar(size * u);
      const start = hero ? layer.departure : null;
      const scale = start ? Math.min(1, start.height / size) : 0.75;
      piece.scale.setScalar(1 - ease * (1 - scale));
      piece.position.x = start ? (ease * (start.left + start.width * 0.5 - x)) / size : 0;
      piece.position.y =
        (start ? (ease * (y - start.top - start.height * 0.5)) / size : 0.11 * ease) + o.k * 0.016;
      piece.position.z = 0.82 * ease;
      piece.rotation.y = (hero ? 0.045 : 0) + 0.428 * o.k - ease * 0.59;
      piece.rotation.x = -0.04 * o.k;
    }
    library.trim(new Set(Array.from(mounted.keys(), (slot) => slot.dataset.figure)));
    if (moving) draw();
    // This pass is clipped at the lip, so scrolling art cannot cover the trim.
    const oldClear = renderer.autoClear;
    const oldTest = renderer.getScissorTest();
    renderer.getScissor(clip);
    renderer.getViewport(viewport);
    try {
      renderer.autoClear = false;
      if (table) renderer.setViewport(area.left, height - area.bottom, area.width, area.height);
      renderer.setScissor(area.left, height - area.bottom, area.width, area.height);
      renderer.setScissorTest(true);
      renderer.clearDepth();
      renderer.render(scene, table ? room.camera : camera);
    } finally {
      if (table) renderer.setViewport(viewport);
      renderer.autoClear = oldClear;
      renderer.setScissor(clip);
      renderer.setScissorTest(oldTest);
    }
  };
}
