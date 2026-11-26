/** Run the exhaustive card matrix when a rule change needs broader interaction coverage. */
import { snapshotState } from '../src/sim/game';
import { recordedGame } from '../test/sim/recordedGameHelpers';
import { allCardCases, auditPositions, checkCardCases } from '../test/sim/aiCardAuditHelpers';
const positions = auditPositions([41, 81, 121].map((turn) => snapshotState(recordedGame('six-duel', turn).state)));
const findings = await checkCardCases(allCardCases(positions), (message) => {
  if (!message.startsWith('card ')) console.log(message);
});
const missing = [...findings.booksShapes].filter(([, row]) => row.walked > 0 && row.moved === 0).map(([shape]) => shape);
const errors = [...findings.stampOff, ...findings.meterLinesOff, ...findings.seenOff, ...findings.unseenOff, ...missing];
console.log(JSON.stringify({ stamped: findings.stamped, seen: findings.seenChecked, indirect: findings.unseenChecked, shapes: findings.booksShapes.size, errors }));
if (errors.length || findings.stamped <= 1000 || findings.seenChecked <= 200 || findings.unseenChecked <= 200 || findings.booksShapes.size <= 15) {
  throw new Error('Card audit failed; see the findings above');
}
