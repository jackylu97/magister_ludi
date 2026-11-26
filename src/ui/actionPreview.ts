import type { CellRef } from './mapView';
import { CLICK_SLOP_PX } from './unitPointer';

export interface ActionPreviewCell extends CellRef {
  /** Optional count of neighbours that contribute to this site. */
  count?: number;
  detail?: string;
}

/**
 * A page shows at most one action preview on the map. There are two kinds:
 *
 * - A hover preview. A row shows its cells while the pointer or the focus is on
 *   it, and takes them down when the pointer or the focus leaves.
 * - A pinned preview. A click on a row that does nothing else (the unit sheet's
 *   "Find Stone Circle sites") keeps its cells on the map. The player has to move
 *   the pointer off the row to read the map, and a hover preview ends there.
 *
 * When a hover preview ends while a pin is up, the map shows the pin again.
 *
 * A pin comes down on Escape, on a second click on its row, on a press outside
 * its panel that is not a drag (a press on the map, for example), and when the
 * panel releases it (`releasePreviewPin`), for example because another unit was
 * selected.
 */
const active = new WeakMap<Document, () => void>();

/** What a pinnable row tells `bindActionPreview`. */
export interface PreviewPinOptions {
  /**
   * Names the row across rebuilds of its panel. A panel builds its rows again on
   * every refresh, so the pin cannot be a button. A new button with the pinned
   * key takes the pin over and shows its cells again, from the state as it is now.
   */
  key: string;
  /** A press inside this element does not take the pin down. Usually the row's panel. */
  panel?: HTMLElement;
}

interface Pin {
  key: string;
  button: HTMLElement;
  show: () => void;
  clear: () => void;
  panel: HTMLElement | null;
  /** Removes the pin's document listeners. */
  listeners: AbortController;
}

const pins = new WeakMap<Document, Pin>();

/** The key of the pinned row on this document, or `null`. */
export function pinnedPreviewKey(doc: Document): string | null {
  return pins.get(doc)?.key ?? null;
}

/**
 * Takes the pin down and clears the map, and ends any hover preview with it.
 * Returns whether there was a pin.
 */
export function releasePreviewPin(doc: Document): boolean {
  const pin = dropPin(doc);
  if (pin === null) return false;
  active.get(doc)?.();
  pin.clear();
  return true;
}

/** Removes the pin record and its listeners, and leaves the map alone. */
function dropPin(doc: Document): Pin | null {
  const pin = pins.get(doc);
  if (pin === undefined) return null;
  pins.delete(doc);
  pin.listeners.abort();
  pin.button.setAttribute('aria-pressed', 'false');
  return pin;
}

function setPin(doc: Document, pin: Omit<Pin, 'listeners'>): void {
  const listeners = new AbortController();
  pins.set(doc, { ...pin, listeners });
  pin.button.setAttribute('aria-pressed', 'true');
  // Escape on the document in the capture phase, as the city screen's pinned
  // yield chip does. The board's own Escape handler (`controls.ts`, on the
  // window in the bubbling phase) would drop the selection, so this one stops
  // the key first: one Escape takes the pin down, a second one deselects. A
  // sheet open over the board hears Escape on the window in the capture phase,
  // which is earlier still, so it closes before the pin comes down.
  doc.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    releasePreviewPin(doc);
  }, { capture: true, signal: listeners.signal });
  // A press is a primary button that goes down and comes up within the click
  // slop. A drag that pans the map is not a press, so the pin stays up while
  // the player pans to look for the rings.
  let press: { x: number; y: number } | null = null;
  doc.addEventListener('pointerdown', (event: PointerEvent) => {
    const panel = pins.get(doc)?.panel ?? null;
    const target = event.target as Node | null;
    const inside = panel !== null && target !== null && panel.contains(target);
    press = event.button === 0 && !inside ? { x: event.clientX, y: event.clientY } : null;
  }, { capture: true, signal: listeners.signal });
  doc.addEventListener('pointerup', (event: PointerEvent) => {
    if (event.button !== 0 || press === null) return;
    const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    press = null;
    if (moved <= CLICK_SLOP_PX) releasePreviewPin(doc);
  }, { capture: true, signal: listeners.signal });
}

/**
 * Binds a row's preview to the pointer and the keyboard. Mouse and keyboard
 * users see the same cells. Escape also ends a hover preview that the pointer
 * opened.
 *
 * Without `pin`, a click ends the preview, because the click does the row's own
 * work. With `pin`, a click pins the preview or, on the pinned row, unpins it.
 * The row then wears `aria-pressed`.
 */
export function bindActionPreview(
  button: HTMLElement,
  show: () => void,
  clear: () => void,
  pin?: PreviewPinOptions,
): void {
  const doc = button.ownerDocument;
  const dismiss = () => {
    if (active.get(doc) !== dismiss) return;
    active.delete(doc);
    doc.removeEventListener('keydown', escape);
    const pinned = pins.get(doc);
    if (pinned !== undefined) pinned.show();
    else clear();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') dismiss();
  };
  const open = () => {
    if (active.get(doc) === dismiss) return;
    active.get(doc)?.();
    active.set(doc, dismiss);
    show();
    doc.addEventListener('keydown', escape);
  };
  button.addEventListener('pointerenter', open);
  button.addEventListener('pointerleave', dismiss);
  button.addEventListener('focus', open);
  button.addEventListener('blur', dismiss);

  if (pin === undefined) {
    button.addEventListener('click', dismiss);
    return;
  }
  const panel = pin.panel ?? null;
  const current = pins.get(doc);
  if (current?.key === pin.key) {
    // The panel was built again: this button takes the pin over and shows the
    // cells as the state now has them.
    current.button = button;
    current.show = show;
    current.clear = clear;
    current.panel = panel;
    button.setAttribute('aria-pressed', 'true');
    show();
  } else {
    button.setAttribute('aria-pressed', 'false');
  }
  button.addEventListener('click', () => {
    if (pins.get(doc)?.key === pin.key) {
      dropPin(doc);
      // The pointer or the focus is usually still on the row, so its hover
      // preview stays until that leaves, as it does for any row.
      if (active.get(doc) !== dismiss) clear();
      return;
    }
    // A pin on another row gives way to this one. This row's cells replace
    // its cells, so nothing is cleared in between.
    dropPin(doc);
    setPin(doc, { key: pin.key, button, show, clear, panel });
    show();
  });
}
