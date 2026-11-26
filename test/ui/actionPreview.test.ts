/**
 * The map's action preview (`src/ui/actionPreview.ts`): a hover preview, and a
 * pinned one that a "Find … sites" row keeps on the map after a click.
 *
 * No DOM in this suite, so the document and the buttons are event targets
 * with the few fields the module reads. A press "inside the panel" is the
 * fake panel's `contains` answering true.
 */
import { describe, expect, it } from 'vitest';
import { bindActionPreview, pinnedPreviewKey, releasePreviewPin } from '../../src/ui/actionPreview';

interface FakeButton extends EventTarget {
  ownerDocument: Document;
  pressed(): string | null;
}

function fakeDoc(): Document {
  return new EventTarget() as unknown as Document;
}

function fakeButton(doc: Document): FakeButton & HTMLElement {
  const attributes = new Map<string, string>();
  const button = Object.assign(new EventTarget(), {
    ownerDocument: doc,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    pressed: () => attributes.get('aria-pressed') ?? null,
  });
  return button as unknown as FakeButton & HTMLElement;
}

function fakePanel(): HTMLElement & { inside: boolean } {
  const panel = { inside: false, contains: () => panel.inside };
  return panel as unknown as HTMLElement & { inside: boolean };
}

function pointer(type: string, x: number, y: number, button = 0): Event {
  return Object.assign(new Event(type), { button, clientX: x, clientY: y });
}

function escapeKey(): Event {
  return Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' });
}

/** A map that records what is drawn on it, as `main.ts`'s `onPreview` would. */
function fakeMap() {
  const map = { marks: '' };
  const show = (what: string) => () => { map.marks = what; };
  const clear = () => { map.marks = ''; };
  return { map, show, clear };
}

it('clears a preview on Escape, and an old button cannot clear a newer preview', () => {
  const doc = fakeDoc();
  const a = fakeButton(doc);
  const b = fakeButton(doc);
  const { map, show, clear } = fakeMap();
  bindActionPreview(a, show('worker'), clear);
  bindActionPreview(b, show('rite'), clear);
  a.dispatchEvent(new Event('pointerenter'));
  expect(map.marks).toBe('worker');
  b.dispatchEvent(new Event('focus'));
  a.dispatchEvent(new Event('pointerleave'));
  expect(map.marks).toBe('rite');
  doc.dispatchEvent(escapeKey());
  expect(map.marks).toBe('');
});

describe('a pinned preview', () => {
  /** A row hovered, clicked, and left: the state a player is in when they look at the map. */
  function pinnedRow() {
    const doc = fakeDoc();
    const panel = fakePanel();
    const row = fakeButton(doc);
    const { map, show, clear } = fakeMap();
    bindActionPreview(row, show('sites'), clear, { key: '7:find:stoneCircle', panel });
    row.dispatchEvent(new Event('pointerenter'));
    row.dispatchEvent(new Event('click'));
    row.dispatchEvent(new Event('pointerleave'));
    return { doc, panel, row, map, show, clear };
  }

  it('stays on the map after the pointer leaves the row, and the row is pressed', () => {
    const { doc, row, map } = pinnedRow();
    expect(map.marks).toBe('sites');
    expect(row.pressed()).toBe('true');
    expect(pinnedPreviewKey(doc)).toBe('7:find:stoneCircle');
  });

  it('a row that is not pinned says so', () => {
    const doc = fakeDoc();
    const row = fakeButton(doc);
    const { show, clear } = fakeMap();
    bindActionPreview(row, show('sites'), clear, { key: 'k' });
    expect(row.pressed()).toBe('false');
    expect(pinnedPreviewKey(doc)).toBeNull();
  });

  it('stays while the map pans: a drag is not a press', () => {
    const { doc, row, map } = pinnedRow();
    doc.dispatchEvent(pointer('pointerdown', 100, 100));
    doc.dispatchEvent(pointer('pointerup', 160, 130));
    expect(map.marks).toBe('sites');
    expect(row.pressed()).toBe('true');
  });

  it('stays through a right-click order on the map', () => {
    const { doc, map } = pinnedRow();
    doc.dispatchEvent(pointer('pointerdown', 100, 100, 2));
    doc.dispatchEvent(pointer('pointerup', 100, 100, 2));
    expect(map.marks).toBe('sites');
  });

  it('comes down on a press outside its panel (on the map)', () => {
    const { doc, row, map } = pinnedRow();
    doc.dispatchEvent(pointer('pointerdown', 100, 100));
    doc.dispatchEvent(pointer('pointerup', 102, 101));
    expect(map.marks).toBe('');
    expect(row.pressed()).toBe('false');
    expect(pinnedPreviewKey(doc)).toBeNull();
  });

  it('stays on a press inside its panel', () => {
    const { doc, panel, map } = pinnedRow();
    panel.inside = true;
    doc.dispatchEvent(pointer('pointerdown', 100, 100));
    doc.dispatchEvent(pointer('pointerup', 100, 100));
    expect(map.marks).toBe('sites');
  });

  it('comes down on Escape, which it keeps from the board', () => {
    const { doc, row, map } = pinnedRow();
    const key = escapeKey();
    doc.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
    expect(map.marks).toBe('');
    expect(row.pressed()).toBe('false');
    // Nothing listens once the pin is down: the next Escape is the board's.
    const next = escapeKey();
    doc.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
  });

  it('comes down on a second click, leaving the hover preview while the pointer is on the row', () => {
    const { doc, row, map } = pinnedRow();
    row.dispatchEvent(new Event('pointerenter'));
    row.dispatchEvent(new Event('click'));
    expect(row.pressed()).toBe('false');
    expect(pinnedPreviewKey(doc)).toBeNull();
    expect(map.marks).toBe('sites');
    row.dispatchEvent(new Event('pointerleave'));
    expect(map.marks).toBe('');
  });

  it('comes down when the panel releases it, as when another unit is selected', () => {
    const { doc, row, map } = pinnedRow();
    expect(releasePreviewPin(doc)).toBe(true);
    expect(map.marks).toBe('');
    expect(row.pressed()).toBe('false');
    expect(releasePreviewPin(doc)).toBe(false);
  });

  it('gives way to another row’s hover, and comes back when that hover ends', () => {
    const { doc, map, show, clear } = pinnedRow();
    const farm = fakeButton(doc);
    bindActionPreview(farm, show('farm sites'), clear);
    farm.dispatchEvent(new Event('pointerenter'));
    expect(map.marks).toBe('farm sites');
    farm.dispatchEvent(new Event('pointerleave'));
    expect(map.marks).toBe('sites');
  });

  it('moves to another pinnable row on a click there', () => {
    const { doc, row, panel, map, show, clear } = pinnedRow();
    const other = fakeButton(doc);
    bindActionPreview(other, show('monastery sites'), clear, { key: '7:find:cliffMonastery', panel });
    other.dispatchEvent(new Event('click'));
    expect(map.marks).toBe('monastery sites');
    expect(other.pressed()).toBe('true');
    expect(row.pressed()).toBe('false');
    expect(pinnedPreviewKey(doc)).toBe('7:find:cliffMonastery');
  });

  it('outlives a rebuild of its panel: the new row with the same key takes it over', () => {
    const { doc, panel, map, clear } = pinnedRow();
    map.marks = 'stale';
    const rebuilt = fakeButton(doc);
    bindActionPreview(rebuilt, () => { map.marks = 'sites, read again'; }, clear, { key: '7:find:stoneCircle', panel });
    expect(map.marks).toBe('sites, read again');
    expect(rebuilt.pressed()).toBe('true');
    // The new row is the one a second click unpins.
    rebuilt.dispatchEvent(new Event('click'));
    expect(pinnedPreviewKey(doc)).toBeNull();
    expect(map.marks).toBe('');
  });

  it('leaves a row without a pin to dismiss on click, as before', () => {
    const doc = fakeDoc();
    const build = fakeButton(doc);
    const { map, show, clear } = fakeMap();
    bindActionPreview(build, show('sites'), clear);
    build.dispatchEvent(new Event('pointerenter'));
    build.dispatchEvent(new Event('click'));
    expect(map.marks).toBe('');
    expect(pinnedPreviewKey(doc)).toBeNull();
  });
});
