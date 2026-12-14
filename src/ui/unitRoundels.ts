/**
 * City garrisons use the same painter as the board. Cache the finished print
 * by badge and paper style. The owner's colored rim is a separate CSS border.
 * Share pending requests so a row of identical units loads its file only once.
 */

import {
  type BadgeClass,
  type BadgeInkStyle,
  type FileBadgeClass,
  BADGE_ICON_FILES,
  badgeAtlasLayout,
  drawUnitBadgeCell,
  loadIcon,
  nationBadgeStyle,
  paperRadiusFraction,
  wildBadgeStyle,
} from '../render3d/badges3d';

/**
 * The pixel box one roundel is printed at.
 *
 * Well over the ~26px it is worn at, for the reason every icon in this project
 * is rasterised large: the mark is a cutout of thin strokes, and a drawing
 * printed at its display size has nothing left to give a high-density display.
 * Smaller than the board's own atlas cell because this one is never
 * mipmapped or seen across a diorama — it is a chip in a row of chips.
 */
const ROUNDEL_CELL = 96;

/**
 * How much larger than the element the drawing is laid, so the *paper* fills it.
 *
 * `drawBadgeCell` paints the parchment disc at `paperRadiusFraction` of the
 * cell — a little under half, because on the board that cell is a quad with the
 * rim geometry standing outside the paper. Here the element **is** the paper: it
 * carries the seat's rim as its own border and clips itself to a circle. So the
 * background is zoomed by the paper's own fraction rather than by a number typed
 * into the stylesheet, which is what keeps the two in step the day the overlap
 * is dialled.
 */
export function roundelZoom(): number {
  return 1 / (2 * paperRadiusFraction());
}

/** The two prints a cell can have, keyed as the atlas keys them. */
function styleKey(wild: boolean): string {
  return wild ? 'wild' : 'nation';
}

function cellKey(badge: BadgeClass, wild: boolean): string {
  return `${badge}|${styleKey(wild)}`;
}

/** Finished prints, by cell key. Never evicted: there are at most two per class. */
const printed = new Map<string, string>();
/** Prints in flight, so a row of six warriors fetches one file and not six. */
const printing = new Map<string, Promise<string | null>>();

/**
 * Prints one cell, or returns the print already made (or in flight).
 *
 * Use the board's painter for all marks, including the composed ships.
 */
export function printRoundel(badge: BadgeClass, wild: boolean): Promise<string | null> {
  const key = cellKey(badge, wild);
  const done = printed.get(key);
  if (done !== undefined) return Promise.resolve(done);
  const flight = printing.get(key);
  if (flight !== undefined) return flight;
  const run = print(badge, wild ? wildBadgeStyle() : nationBadgeStyle()).then((uri) => {
    if (uri !== null) printed.set(key, uri);
    printing.delete(key);
    return uri;
  });
  printing.set(key, run);
  return run;
}

async function print(badge: BadgeClass, style: BadgeInkStyle): Promise<string | null> {
  // A one-cell atlas: the layout arithmetic is a function of the count, so
  // asking it for one is asking the shipping function rather than working out
  // an origin here.
  const layout = badgeAtlasLayout(1, 1, ROUNDEL_CELL);
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext('2d');
  // No 2D context at all — a headless page, or a browser refusing one. The row
  // draws rims with no marks in them, which is the same visible-but-harmless
  // fallback the atlas makes when it cannot print.
  if (!context) return null;

  const file = BADGE_ICON_FILES[badge as FileBadgeClass];
  const icon = file === undefined ? null : await loadIcon(file);
  drawUnitBadgeCell(context, badge, icon, 0, layout, style);
  return canvas.toDataURL('image/png');
}

/**
 * Hangs one cell's drawing on an element, now or as soon as it is printed.
 *
 * The element carries the mark as a custom property rather than as an `<img>`
 * child, so the stylesheet decides how it is laid, clipped and rimmed — and so a
 * roundel whose print has not arrived is an element with one property missing
 * rather than an element with a broken picture in it.
 *
 * `dataset.roundel` is the stamp that makes the late arrival safe. A banner's
 * row is rebuilt when the pieces standing in the town change, and an element may
 * well have been repainted for a different piece by the time an icon comes back
 * off the network; the stamp says whether the drawing that just finished is
 * still the one this element is waiting for.
 */
export function dressRoundel(element: HTMLElement, badge: BadgeClass, wild: boolean): void {
  const key = cellKey(badge, wild);
  element.dataset.roundel = key;
  const done = printed.get(key);
  if (done !== undefined) {
    element.style.setProperty('--roundel-mark', `url("${done}")`);
    return;
  }
  element.style.removeProperty('--roundel-mark');
  void printRoundel(badge, wild).then((uri) => {
    if (uri === null || element.dataset.roundel !== key) return;
    element.style.setProperty('--roundel-mark', `url("${uri}")`);
  });
}
