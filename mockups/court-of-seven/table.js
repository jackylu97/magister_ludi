// A fixed Age III table. No game state, saves or network services are touched.
export const colors = {
  violet: '#d284ff',
  azure: '#5caaff',
  fire: '#ff5333',
  amber: '#ffae25',
  unearned: '#e4c9a3',
};
export const offers = [
  {
    name: 'Population',
    unit: 'citizens',
    now: 46,
    marks: [42, 57, 72],
    ink: 'violet',
    art: 'congregation',
  },
  {
    name: 'Science & culture',
    unit: 'gained this age',
    now: 2688,
    marks: [3143, 4191, 5239],
    ink: 'azure',
    art: 'starReaders',
  },
  {
    name: 'Empire score',
    unit: 'points',
    now: 1286,
    marks: [1206, 1609, 2012],
    ink: 'violet',
    art: 'cathedralsOfTheSky',
  },
];
export const players = [
  { name: 'Lorenzo', color: '#e25346', beads: ['violet', 'violet', 'amber'] },
  {
    name: 'Sejong',
    color: '#8e99ff',
    beads: ['violet', 'violet', 'azure', 'azure'],
    offer: 1,
    mark: 1,
    now: 3272,
  },
  { name: 'Cleopatra', color: '#2bc4aa', beads: ['violet', 'amber'], offer: 0, mark: 2, now: 51 },
  {
    name: 'Pachacuti',
    color: '#efa738',
    beads: ['violet', 'violet', 'fire'],
    offer: 2,
    mark: 1,
    now: 1102,
  },
];
export const fmt = (n) => n.toLocaleString('en-US');
export const award = (n) => n + ' bead' + (n === 1 ? '' : 's');
export const count = 7;
