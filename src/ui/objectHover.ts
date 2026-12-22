import { element } from './dom';
import type { AnchorBox, CardBox } from './infoCard';

/** Keep the point aimed at the piece even when a viewport edge moves the label. */
export function placeObjectHover(anchor: AnchorBox, card: CardBox, view: CardBox, gap = 10) {
  const center = (anchor.left + anchor.right) / 2;
  const left = Math.max(gap, Math.min(center - card.width / 2, view.width - card.width - gap));
  const roomBelow = view.height - anchor.bottom;
  const above = roomBelow < card.height + 2 * gap && anchor.top > roomBelow;
  const wanted = above ? anchor.top - gap - card.height : anchor.bottom + gap;
  const top = Math.max(gap, Math.min(wanted, view.height - card.height - gap));
  const tail = Math.max(17, Math.min(center - left, card.width - 17));
  return { left, top, tail, above };
}

let active: { anchor: HTMLElement; hide(): void } | undefined;

/** A single, pointer-transparent label outside the clipped shelves and projected shrine. */
export function bindObjectHover(
  anchor: HTMLElement,
  kind: string,
  name: string,
  describe: (body: HTMLElement) => void,
): void {
  function show(): void {
    if (active?.anchor === anchor || anchor.closest('.is-dragging, [inert]')) return;
    const layer = anchor.closest('.court-layer');
    if (!layer) return;
    active?.hide();

    const label = element('div', 'object-hover');
    const body = element('div', 'object-hover-body');
    describe(body);
    body.id = 'object-hover-detail';
    label.setAttribute('role', 'tooltip');
    label.append(element('span', 'object-hover-kind', kind), element('strong', 'object-hover-name', name), body);
    layer.append(label);
    anchor.setAttribute('aria-describedby', body.id);

    // The shrine reprojects its controls as the camera and the votives tilt.
    // Follow only the current piece, including a shelf scrolling under focus.
    let frame = 0;
    function follow(): void {
      const bounds = anchor.getBoundingClientRect();
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (!bounds.width || anchor.closest('[inert]') || bounds.bottom < 0 || bounds.top > height || bounds.left > width || bounds.right < 0) {
        hide();
        return;
      }
      const at = placeObjectHover(bounds, { width: label.offsetWidth, height: label.offsetHeight }, { width, height });
      const left = Math.round(at.left) + 'px';
      const top = Math.round(at.top) + 'px';
      const tail = Math.round(at.tail) + 'px';
      if (label.style.left !== left) label.style.left = left;
      if (label.style.top !== top) label.style.top = top;
      if (label.style.getPropertyValue('--hover-tail') !== tail) label.style.setProperty('--hover-tail', tail);
      label.toggleAttribute('data-above', at.above);
      frame = requestAnimationFrame(follow);
    }
    // Pass scrolling back to the shelf once the label reaches either end.
    function scrollBy(event: KeyboardEvent | WheelEvent, amount: number): void {
      if (event.ctrlKey || event.metaKey || body.scrollHeight <= body.clientHeight) return;
      const before = body.scrollTop;
      body.scrollTop += amount;
      if (body.scrollTop !== before) event.preventDefault();
    }
    function page(event: KeyboardEvent): void {
      if (event.key === 'Escape') hide(); // Let the sheet handle its usual Escape action.
      if (event.key === 'PageDown') scrollBy(event, body.clientHeight);
      if (event.key === 'PageUp') scrollBy(event, -body.clientHeight);
    }
    function scroll(event: WheelEvent): void {
      scrollBy(event, event.deltaY);
    }
    function hide(): void {
      cancelAnimationFrame(frame);
      anchor.removeEventListener('wheel', scroll);
      window.removeEventListener('keydown', page, true);
      anchor.removeAttribute('aria-describedby');
      label.remove();
      active = undefined;
    }
    active = { anchor, hide };
    window.addEventListener('keydown', page, true);
    anchor.addEventListener('wheel', scroll, { passive: false });
    follow();
  }
  function leave(): void {
    if (active?.anchor === anchor) active.hide();
  }
  anchor.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') show();
  });
  anchor.addEventListener('focus', () => {
    if (anchor.matches(':focus-visible')) show();
  });
  anchor.addEventListener('pointerleave', leave);
  anchor.addEventListener('blur', leave);
}
