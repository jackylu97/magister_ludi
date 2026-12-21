// Hand-picked build ideas for the recorded games. Each pair shares a
// specific investment or condition. Owning both does not imply a payout.
const examples = [
  ['hypatia', ['commonFestivals', 'thePublicPeace', 'theatreOfDionysus', 'theForbiddenSilks', 'aristocracy']],
  ['templeOfThoth', ['keeperOfTheHearth', 'enheduanna']],
  ['theHorrea', ['keeperOfTheHearth']],
  ['ancestorWorship', ['theHorrea', 'localClerks', 'wallsOfUruk', 'hallOfDeeds']],
  ['theCommonRoad', ['pytheas']],
  ['theWaterBoards', ['theTempleBaths']],
  ['thePrintersCharter', ['theCommonRoad', 'pytheas']],
  ['theGiftOfTheRiver', ['theSurveyorsCharter']],
];
export function examplesFor(entry, cards) {
  const result = [];
  for (const [a, others] of examples) {
    const ids = entry.card === a ? others : others.includes(entry.card) ? [a] : [];
    for (const id of ids) {
      const partner = cards.find((e) => e.card === id);
      if (partner) result.push(partner);
    }
  }
  return result;
}
