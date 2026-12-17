/**
 * **A demo of the payout show**, for judging the look in the real game. It is
 * not joined to the game rules: each button plays a made-up payout over
 * whatever is on the screen, with real cards and the screen's real targets
 * (the top bar's banks, the first town banners, the draft button). `main.ts`
 * mounts it only when the address carries `?payouts`.
 */

import type { OrderId } from '../sim/statecraftData';
import { element } from './dom';
import { createPayoutShow, type PayoutEvent, type PayoutPoint } from './payoutShow';

export interface PayoutDemo {
  dispose(): void;
}

function centreOf(node: Element): PayoutPoint {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** The town banners that are on the screen now, left to right. */
function bannersOnScreen(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('#banners .city-banner')]
    .filter((banner) => {
      const box = banner.getBoundingClientRect();
      return box.width > 0 && box.left > 0 && box.right < window.innerWidth && box.top > 80 && box.bottom < window.innerHeight;
    })
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
}

export function mountPayoutDemo(): PayoutDemo {
  const show = createPayoutShow();
  const panel = element('div', 'payout-demo');
  let restore: (() => void) | null = null;

  const bank = (key: string): HTMLElement | null => document.querySelector<HTMLElement>(`#civ-yields .civ-yield.is-${key}`);
  const middle = (): PayoutPoint => ({ x: window.innerWidth * 0.56, y: window.innerHeight * 0.62 });
  const townName = (banner: HTMLElement): string => banner.querySelector('.city-banner-name')?.textContent?.trim() ?? 'the town';

  function reset(): void {
    restore?.();
    restore = null;
  }

  function button(label: string, run: () => void): void {
    const node = element('button', undefined, label);
    node.type = 'button';
    node.addEventListener('click', () => {
      reset();
      run();
    });
    panel.append(node);
  }

  button('A kill pays gold', () => {
    show.play([{ card: 'theRansoms' as OrderId, voice: 'gold', amount: 28, origin: middle(), target: bank('gold') }]);
  });

  button('A payout finishes a build', () => {
    const banner = bannersOnScreen()[0] ?? null;
    const target = banner?.querySelector<HTMLElement>('.city-banner-production') ?? banner;
    const event: PayoutEvent = {
      card: 'theArmyContractors' as OrderId,
      voice: 'production',
      amount: 40,
      origin: banner ? centreOf(banner) : middle(),
      target,
    };
    if (banner) event.result = { anchor: banner, title: 'Granary finished', by: `by The Army Contractors · 3 turns early in ${townName(banner)}` };
    show.play([event]);
  });

  button('A payout opens a draft', () => {
    const draft = document.getElementById('drawer-culture');
    const fill = document.getElementById('empire-draft-fill');
    const banners = bannersOnScreen();
    const site = banners[banners.length - 1];
    const event: PayoutEvent = {
      card: 'magisterialTheHeralds' as OrderId,
      voice: 'culture',
      amount: 30,
      origin: site ? centreOf(site) : middle(),
      target: bank('culture'),
    };
    if (draft) {
      event.result = {
        anchor: draft,
        title: 'Draft ready',
        by: 'opened by The Heralds',
        onShown: () => {
          // The demo fills the bar itself, because no culture was paid.
          const before = fill?.style.width ?? '';
          if (fill) fill.style.width = '100%';
          draft.classList.add('payout-hit');
          restore = () => {
            if (fill) fill.style.width = before;
            draft.classList.remove('payout-hit');
          };
        },
      };
    }
    show.play([event]);
  });

  button('Start of turn: three cards', () => {
    const banner = bannersOnScreen()[0] ?? null;
    const build = banner?.querySelector<HTMLElement>('.city-banner-production') ?? banner;
    const first: PayoutEvent = { card: 'expansionistGranaryLevies' as OrderId, voice: 'production', amount: 15, origin: middle(), target: build };
    if (banner) first.result = { anchor: banner, title: 'Library finished', by: `by Granary Levies · 1 turn early in ${townName(banner)}` };
    show.play(
      [
        first,
        { card: 'theThankOfferings' as OrderId, voice: 'faith', amount: 16, origin: middle(), target: bank('faith') },
        { card: 'illuminatedTreatises' as OrderId, voice: 'culture', amount: 24, origin: middle(), target: bank('culture') },
      ],
      { heading: 'Since your last turn', more: 'and 2 more cards paid +31 gold' },
    );
  });

  document.body.append(panel);
  return {
    dispose: () => {
      reset();
      show.dispose();
      panel.remove();
    },
  };
}
