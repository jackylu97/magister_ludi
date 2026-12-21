// The short reading shared by the shelf, the desk and the Atlas. Use the
// live clauses so balance changes carry through and unfamiliar effects survive.
import { describeBuildingRow } from '../../src/sim/statecraft';
import { element } from '../../src/ui/dom';
import { setDescriptorText, stripRefs } from '../../src/ui/keywords';

function abridge(text, name) {
  return text
    .replace(', in every city with ' + name, ' here')
    .replace('in every city with ' + name, 'here')
    .replace('in this city, your capital', 'in the capital')
    .replace(', in your capital', ' in the capital')
    .replace('a city with ' + name + ' may spend one citizen for', 'Here, spend 1 citizen for')
    .replace('per citizen before the levy (once every ', 'per pre-levy citizen (every ')
    .replace(/^(.*) of the faith here is gained again as science$/, 'Also gain $1 of local faith as science')
    .replace(
      'gaining a unit in a city with ' +
        name +
        ' grants a second unit of the same kind; the copy does not create another copy',
      'Each unit gained here comes with one copy',
    )
    .replace(/the works on every hex carrying a great person[’']s work pay/, 'Great Work yields')
    .replace('the technology you are researching is finished', 'Finish current research')
    .replace('a Doctrine draft opens', 'Draft a Doctrine')
    .replace('a god is named, and your faith is not spent', 'Name a god for free')
    .replace(
      /^a great person of the (.*)s is offered$/,
      (_, family) => 'Great ' + family[0].toUpperCase() + family.slice(1) + ' offer',
    )
    .replace(/^an? (.*) is raised here as well$/, 'Free $1 here')
    .replace(/^you have one more (.+) chair$/, '+1 $1 chair')
    .replace('per building in your cities that supplies faith', 'per faith building')
    .replace('in every city with a unit standing in it', 'in cities with a unit')
    .replace('in every city with a ', 'in cities with a ')
    .replace('in every city while it is keeping a rite', 'in cities holding rites')
    .replace(' on every hex beside a mountain, once for each mountain', ' per adjacent mountain')
    .replace(' on every water hex carrying a resource', ' on sea resources')
    .replace(' on every improved hex carrying a resource', ' on improved resources')
    .replace(' on every hex carrying a strategic resource', ' on strategic resources')
    .replace(' on every hex carrying ', ' on ')
    .replace(/ on every hex with an? /, ' per ')
    .replace(', for each great scholar you have gained this game', ' per Great Scholar gained')
    .replace(' on every ', ' per ')
    .replace(' card in every ', ' card per ')
    .replace(' trade routes for your empire', ' trade routes')
    .replace(' combat strength ', ' strength ')
    .replace('enemy units in your territory have ', 'Enemies in your territory get ')
    .replace(', to a minimum of one', ' (min 1)')
    .replace('ships: ', 'Ships gain ')
    .replace(
      'capturing a city completes your current technology',
      'Capture a city to finish current research',
    )
    .replace('newly created ', 'New ')
    .replace('spreads your religion ', 'Spread religion with ')
    .replace(' to every city within ', ' within ');
}

export function wonderNote(entry) {
  const copy = element('div', 'syn-copy');
  if (entry.sub) copy.append(element('p', 'syn-city', entry.sub.replace(/^with /, '')));
  const lines = [],
    gifts = [];
  let affinity;
  for (const clause of describeBuildingRow(entry.card)) {
    const text = stripRefs(clause.text);
    if (text === '+10 renown the turn it is finished') continue;
    const renown = text.match(/^([+-]\d+) renown per turn(?:, favouring (.+))?$/);
    if (renown) {
      if (+renown[1]) lines.push(renown[1] + ' renown/turn');
      if (renown[2]) affinity = renown[2];
      continue;
    }
    const gift = text.startsWith('on completion, ');
    (gift ? gifts : lines).push(abridge(text.replace(/^on completion, /, ''), entry.name));
  }
  if (affinity) {
    const i = lines.findIndex((line) => line.endsWith(' renown/turn'));
    if (i === -1) lines.push('Favours ' + affinity);
    else lines[i] += ' (' + affinity + ')';
  }
  if (gifts.length) lines.push('On completion — ' + gifts.join(' · '));
  for (const text of lines) {
    const line = element('p');
    setDescriptorText(line, text, { linked: false });
    copy.append(line);
  }
  return copy;
}
