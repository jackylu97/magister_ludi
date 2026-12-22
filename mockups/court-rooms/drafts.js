import './pages.css';
import '../../src/ui/draftTable.css';
import { createOfferCard } from '../../src/ui/offerCard';
import { offerBackNode } from '../../src/ui/cardDeal';
import { STAMP_TIMING } from '../../src/ui/cardStamp';
import { element } from '../../src/ui/dom';
import { draftFace } from '../../src/ui/draftFaces';
import { draftTable } from './draftTable';
import { draftHand, draftSample, samples } from './draftHands';

// The game's offer controller owns the reveal, chosen card, keyboard handling,
// redraw price, confirmation and impact stamp in every room.
function dealAt(root, { leave, finish, fail }) {
  const overlay = element('div', 'offer-overlay');
  overlay.hidden = true;
  root.append(overlay);
  let exit;
  const offer = createOfferCard(overlay, {
    onPhase(phase) {
      if (phase === 'hidden') leave();
    },
  });
  function clear() {
    clearTimeout(exit);
    offer.clear();
  }
  function deal(sample) {
    const hand = sample.hand();
    const { kind, options } = hand;
    const mark = { greatPerson: 'laurel', government: 'crown', doctrine: 'crown' }[kind] ?? 'sun';
    function take(index) {
      try {
        const result = sample.choose(index);
        if (result.next) return deal(sample);
        const done = () => finish(options[index], result);
        if (overlay.hasAttribute('data-settled')) exit = setTimeout(done, STAMP_TIMING.exitMs);
        else done();
      } catch (error) {
        fail(error);
      }
    }
    offer.show(
      {
        ...hand,
        back: () => offerBackNode(mark),
        options: options.map((option, i) => option.dress ? option : ({
          ...option,
          payoff: option.label,
          dress: () => draftFace(option, i),
        })),
      },
      take,
      hand.pass ? () => take(null) : undefined,
      (currency) => {
        try {
          sample.redraw(currency);
          deal(sample);
        } catch (error) {
          fail(error);
        }
      },
    );
    const close = overlay.querySelector('.offer-look');
    close.ariaLabel = 'Put this hand aside';
    close.title = 'Put this hand aside (Esc). Nothing is spent.';
  }
  return {
    deal,
    clear,
    dispose() {
      clear();
      offer.dispose();
    },
  };
}

let paint;
function render(renderer) {
  paint ??= draftTable();
  paint(renderer);
}

// A live offer in one of the other rooms keeps its own state and pending hand.
export function openDraft({ state, seat, kind, finish, fail, pause, refresh }, onClose, play) {
  const dialog = element('dialog', 'court-page dh-table');
  dialog.ariaLabel = { belief: 'Beliefs', greatPerson: 'Great People', council: 'Council draft' }[kind];
  const close = () => {
    if (!dialog.open) return;
    table.dispose();
    dialog.close();
    dialog.remove();
    onClose();
    refresh();
  };
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('button')) play();
  });
  const table = dealAt(dialog, {
    leave: close,
    finish(option, result) {
      close();
      finish?.(option, result);
    },
    fail(error) {
      close();
      fail(error);
    },
  });
  dialog.addEventListener('cancel', close);
  pause?.();
  document.body.append(dialog);
  dialog.showModal();
  try {
    table.deal(draftHand(state, seat, kind));
  } catch (error) {
    close();
    fail(error);
    return null;
  }
  return { close };
}

export function drafts(root) {
  root.classList.add('dh-table');
  const picker = element('select', 'dh-samples');
  picker.ariaLabel = 'Draft type';
  for (const [key, [name]] of Object.entries(samples)) picker.add(new Option(name, key));
  const message = element('div', 'dh-result');
  message.hidden = true;
  root.append(picker, message);
  let revision = 0;
  let sample;
  const table = dealAt(root, {
    leave() {
      showResult('The offer waits', 'Resume draft', () => {
        message.hidden = true;
        table.deal(sample);
      });
    },
    finish(option) {
      showResult(option ? option.title : 'Hand passed', 'Deal again', load);
    },
    fail(error) {
      showResult(error.message, 'Try again', load);
    },
  });
  function showResult(title, action, press) {
    const button = element('button', 'dh-again', action);
    button.onclick = press;
    const back = element('a', 'dh-back', 'Back to Council');
    back.href = '#orders';
    message.replaceChildren(element('h2', '', title), button, back);
    message.hidden = false;
    button.focus();
  }
  async function load() {
    const ticket = ++revision;
    table.clear();
    message.hidden = true;
    try {
      const next = await draftSample(picker.value);
      if (ticket !== revision) return;
      sample = next;
      table.deal(sample);
    } catch (error) {
      if (ticket === revision) showResult(error.message, 'Try again', load);
    }
  }
  picker.onchange = () => {
    const url = new URL(location.href);
    url.searchParams.set('draft', picker.value);
    history.replaceState(history.state, '', url);
    load();
  };
  return {
    render,
    isStill: () => true,
    show() {
      const key = new URL(location.href).searchParams.get('draft');
      picker.value = Object.hasOwn(samples, key) ? key : 'order';
      load();
    },
    hide() {
      revision++;
      table.clear();
      sample = null;
    },
  };
}
