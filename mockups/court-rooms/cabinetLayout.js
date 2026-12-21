// Normalized shelf coordinates shared by the model and the interactive prints.
// Compress large payouts and leave a floor for cards with no numeric effect.
export function compartments(amounts) {
  // Two rows of three keep a six-piece shelf from leaving two tall, empty arches.
  const columns = amounts.length <= 4 ? amounts.length : Math.ceil(amounts.length / 2);
  const peak = Math.max(1, ...amounts);
  const weight = amounts.map((value) => Math.sqrt(value / peak));
  const widths = weight.slice(0, columns).map((value, i) => 1 + 0.65 * (value + (weight[i + columns] ?? 0)));
  const total = widths.reduce((a, b) => a + b, 0);
  const cells = [];
  let x = 0;
  for (const [i, width] of widths.entries()) {
    const w = width / total;
    const below = i + columns;
    const h = below < amounts.length ? 0.5 + 0.165 * (weight[i] - weight[below]) : 1;
    cells[i] = { x, y: 0, w, h };
    if (below < amounts.length) cells[below] = { x, y: h, w, h: 1 - h };
    x += w;
  }
  return cells;
}
