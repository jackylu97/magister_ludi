// One marginal note from the census taker. The numbers get the rest of the page.
// Use the actual counts, including ties, before rounding for the score column.
const verdicts = {
  cardYields: [
    'The others would like to inspect your sleeves.',
    'Your rivals played their cards. You sorted yours.',
  ],
  cities: ['Your neighbours are down to naming streets.', 'Shall I count the tents as well?'],
  culture: ['Even your enemies know the chorus.', 'Your greatest contribution to the arts was the interval.'],
  food: [
    'The grain has grander lodgings than the farmers.',
    'Your cooks have perfected the art of boiling water.',
  ],
  production: ['Even your statues look overworked.', 'The scaffolding is now a local landmark.'],
  gold: ['Your treasurer charged me to count it.', 'Your creditors sent me a more generous estimate.'],
  faith: ['Even the sceptics paid a tithe.', 'Your prayers appear to be in a queue.'],
  technologies: ['Your rivals have discovered plagiarism.', 'I see the wheel is still under discussion.'],
  science: [
    'Your scholars have proved the others wrong. Again.',
    'An excellent theory. Pity about the evidence.',
  ],
  drafts: ['A law for every occasion. Sometimes two.', 'Your council has voted to meet again.'],
  followers: ['Your rivals pray for fewer converts.', 'I counted the preacher out of courtesy.'],
  citizens: ['Your last census taker retired halfway through.', 'Even the census taker felt lonely.'],
  armyStrength: ['Your neighbours suddenly favour diplomacy.', 'Your army has an excellent hiding place.'],
  landHeld: ['Your border is costing me a fortune in ink.', 'I nearly covered your realm with my thumb.'],
  wondersHeld: ['Even your ruins draw a crowd.', 'Your architects speak fondly of the plans.'],
};

export function censusVerdict({ rows, stat }, playerId) {
  const place = rows.findIndex((row) => row.playerId === playerId);
  if (rows.every((row) => row.figure === 0)) return 'A rare display of universal restraint.';
  if (place < 0) return 'The victors have kindly offered to check my sums.';
  const score = rows[place].figure;
  const top = rows[0].figure;
  if (rows.some((row, i) => i !== place && row.figure === score)) {
    if (score === top) return 'You may each wear the crown on alternate days.';
    if (score === 0) return 'You share the honour of contributing nothing.';
    return 'Every tied court insists I list it first.';
  }
  if (place === 0) {
    const second = rows[1]?.figure;
    if (stat === 'cities' && top - second === 1) return 'One town ahead. I’d lock the gates.';
    if (second >= top * 0.9) return 'Write the victory speech in pencil.';
    if (stat === 'production' && top > second * 2) return 'Your workshops could build you a better rival.';
  }
  if (place === 1 && score >= top * 0.9) return 'A narrow defeat. Your poets have already corrected it.';
  return verdicts[stat][place === 0 ? 0 : 1];
}
