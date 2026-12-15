/**
 * City garrisons use the same painter as the board. Cache the finished print
 * by badge and paper style. The owner's colored rim is a separate CSS border.
 */

import {
  type BadgeClass,
  badgeAtlasLayout,
  drawUnitBadgeCell,
  nationBadgeStyle,
  paperRadiusFraction,
  wildBadgeStyle,
} from '../render3d/badges3d';

/** Print above display size so cutouts stay sharp on high-density screens. */
const ROUNDEL_CELL = 96;

/**
 * How much larger than the element the drawing is laid, so the *paper* fills it.
 *
 * `drawUnitBadgeCell` paints the parchment disc at `paperRadiusFraction` of the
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

/** Two possible prints per badge. The owner rim is painted separately in CSS. */
const printed = new Map<string, string>();
const layout = badgeAtlasLayout(1, 1, ROUNDEL_CELL);

export function printRoundel(badge: BadgeClass, wild: boolean): string | null {
  const key = badge + (wild ? '|wild' : '|nation');
  const cached = printed.get(key);
  if (cached !== undefined) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext('2d');
  if (!context) return null;

  drawUnitBadgeCell(context, badge, 0, layout, wild ? wildBadgeStyle() : nationBadgeStyle());
  const uri = canvas.toDataURL('image/png');
  printed.set(key, uri);
  return uri;
}

export function dressRoundel(element: HTMLElement, badge: BadgeClass, wild: boolean): void {
  const uri = printRoundel(badge, wild);
  if (uri === null) element.style.removeProperty('--roundel-mark');
  else element.style.setProperty('--roundel-mark', 'url("' + uri + '")');
}
