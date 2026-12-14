// Check authored nodes and Bézier handles without a browser. Relative
// coordinates are offsets from the start of each segment. Arc flags and
// radii are not points. The browser review checks the full curve bounds.
const arity: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, A: 7 };

export function pathPoints(d: string): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  let x = 0, y = 0, startX = 0, startY = 0;
  for (const [, letter, args] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const command = letter!.toUpperCase();
    if (command === 'Z') {
      x = startX;
      y = startY;
      continue;
    }
    const n = args!.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    const count = arity[command];
    if (!count || !n.length || n.length % count) throw new Error('Unsupported mark path segment: ' + letter + args);
    const relative = command !== letter;
    for (let i = 0; i < n.length; i += count) {
      const dx = relative ? x : 0;
      const dy = relative ? y : 0;
      if (command === 'H') x = dx + n[i]!;
      else if (command === 'V') y = dy + n[i]!;
      else {
        if (command === 'C' || command === 'Q') {
          for (let j = i; j < i + count - 2; j += 2) {
            points.push({ x: dx + n[j]!, y: dy + n[j + 1]! });
          }
        }
        x = dx + n[i + count - 2]!;
        y = dy + n[i + count - 1]!;
      }
      if (command === 'M' && i === 0) {
        startX = x;
        startY = y;
      }
      points.push({ x, y });
    }
  }
  return points;
}
