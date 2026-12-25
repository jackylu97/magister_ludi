/**
 * **A demo of the payout show**, for judging the look in the real game. It is
 * not joined to the game rules: each button plays a made-up payout over the
 * real screen, with real cards, the player's real towns and the screen's real
 * targets (the top bar's banks, the town banners, the draft button). `main.ts`
 * mounts it only when the address carries `?payouts`.
 */

import type { OrderId } from '../sim/statecraftData';
import { element } from './dom';
import { createPayoutShow, type PayoutEvent, type PayoutPlace, type PayoutPoint } from './payoutShow';

/** A town of the local player, as the demo needs it. */
export interface PayoutDemoTown {
  name: string;
  col: number;
  row: number;
}

export interface PayoutDemoOptions {
  /** The local player's towns now. */
  towns(): PayoutDemoTown[];
  /** Moves the camera to a town. */
  panTo(town: PayoutDemoTown): void;
  /** Where a town is on the screen now. The point may be off the screen. */
  project(town: PayoutDemoTown): PayoutPoint | null;
}

export interface PayoutDemo {
  dispose(): void;
}

/** How long the demo waits for the camera before the card appears. */
const PAN_WAIT = 420;

export function mountPayoutDemo(options: PayoutDemoOptions): PayoutDemo {
  const show = createPayoutShow();
  const panel = element('div', 'payout-demo');
  let restore: (() => void) | null = null;
  let waiting = 0;

  const bank = (key: string): HTMLElement | null => document.querySelector<HTMLElement>(`#civ-yields .civ-yield.is-${key}`);
  const middle = (): PayoutPoint => ({ x: window.innerWidth * 0.5, y: window.innerHeight * 0.6 });

  /**
   * A town as a place: the build mark on its banner while the banner is on the
   * screen, and the town's point on the map when it is not.
   */
  function townPlace(town: PayoutDemoTown): PayoutPlace {
    return () => {
      const point = options.project(town);
      if (point === null) return null;
      for (const banner of document.querySelectorAll<HTMLElement>('#banners .city-banner')) {
        if (banner.querySelector('.city-banner-name')?.textContent?.trim() !== town.name) continue;
        const box = (banner.querySelector<HTMLElement>('.city-banner-production') ?? banner).getBoundingClientRect();
        if (box.width > 0) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      }
      return point;
    };
  }

  function reset(): void {
    window.clearTimeout(waiting);
    restore?.();
    restore = null;
  }

  /** Moves the camera to a town, then runs the show once the camera is there. */
  function atTown(town: PayoutDemoTown | undefined, run: (origin: PayoutPoint) => void): void {
    if (town === undefined) {
      run(middle());
      return;
    }
    options.panTo(town);
    waiting = window.setTimeout(() => run(options.project(town) ?? middle()), PAN_WAIT);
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
    const town = options.towns()[0];
    atTown(town, (origin) => {
      const event: PayoutEvent = {
        card: 'theArmyContractors' as OrderId,
        voice: 'production',
        amount: 40,
        origin,
        target: town ? townPlace(town) : null,
      };
      if (town) {
        event.result = {
          anchor: townPlace(town),
          eyebrow: 'Finished',
          title: 'Granary',
          by: 'The Army Contractors',
          detail: `3 turns early · ${town.name}`,
        };
      }
      show.play([event]);
    });
  });

  button('A payout opens a draft', () => {
    const draft = document.getElementById('drawer-culture');
    const fill = document.getElementById('empire-draft-fill');
    const towns = options.towns();
    atTown(towns[towns.length - 1], (origin) => {
      const event: PayoutEvent = { card: 'magisterialTheHeralds' as OrderId, voice: 'culture', amount: 30, origin, target: bank('culture') };
      if (draft) {
        event.result = {
          anchor: draft,
          eyebrow: 'Opened',
          title: 'A new draft',
          by: 'The Heralds',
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
  });

  button('Start of turn: three cards', () => {
    const towns = options.towns();
    const first = towns[0];
    const second = towns[1] ?? first;
    // The camera goes to the first town that was paid. The second town's
    // payout flies toward it, on the screen or off it.
    atTown(first, () => {
      const events: PayoutEvent[] = [
        { card: 'expansionistGranaryLevies' as OrderId, voice: 'production', amount: 15, origin: middle(), target: first ? townPlace(first) : null },
        { card: 'theRoyalWorkshops' as OrderId, voice: 'production', amount: 8, origin: middle(), target: second ? townPlace(second) : null },
        { card: 'illuminatedTreatises' as OrderId, voice: 'culture', amount: 24, origin: middle(), target: bank('culture') },
      ];
      if (first) {
        events[0]!.result = { anchor: townPlace(first), eyebrow: 'Finished', title: 'Library', by: 'Granary Levies', detail: `1 turn early · ${first.name}` };
      }
      if (second && second !== first) {
        events[1]!.result = { anchor: townPlace(second), eyebrow: 'Finished', title: 'Walls', by: 'The Royal Workshops', detail: `2 turns early · ${second.name}` };
      }
      show.play(events, { heading: 'Since your last turn', more: 'and 2 more cards paid +31 gold' });
    });
  });

  // Scaling cards. Each button plays a made-up event at a town.
  button('Scaler: a town founded', () => {
    const towns = options.towns();
    atTown(towns[towns.length - 1], (origin) => {
      show.tick([{ name: 'The Book of Settlements', from: '+8%', to: '+10%', voice: 'production' }], origin);
    });
  });

  button('Scaler: one event, three cards', () => {
    atTown(options.towns()[0], (origin) => {
      show.tick(
        [
          { name: 'The Metropolis', from: '+8', to: '+10', voice: 'food' },
          { name: 'The Book of Settlements', from: '+8%', to: '+10%', voice: 'gold' },
          { name: 'The Provincial Assemblies', from: '+2', to: '+3', voice: 'science' },
        ],
        origin,
      );
    });
  });

  button('Scaler: a step card, not yet', () => {
    atTown(options.towns()[0], (origin) => {
      show.tick([{ name: 'The Karum of Kanesh', from: '+1 route', to: '+1 route', progress: { have: 1, need: 2 } }], origin);
    });
  });

  button('Scaler: a step card, reached', () => {
    atTown(options.towns()[0], (origin) => {
      show.tick([{ name: 'The Karum of Kanesh', from: '+1 route', to: '+2 routes', progress: { have: 2, need: 2 } }], origin);
    });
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
