// Notches stay at the measured values. Captions can slide sideways on a
// crowded track, with a gilt leader back to the actual notch.
export function markCentres(positions: readonly number[], left: number, right: number, gap: number) {
  const centres: number[] = [];
  for (let i = 0; i < positions.length; i++) {
    const min = i ? centres[i - 1] + gap : left;
    const max = right - (positions.length - i - 1) * gap;
    centres.push(Math.min(max, Math.max(min, positions[i])));
  }
  return centres;
}

// Leave ivory counters on short rods. When the count grows, compress the
// beads along the spindle, retaining the actual order and family of every one.
export function rodBeads(count: number, height: number) {
  const places = Math.max(7, count);
  const radius = Math.min(.196, height * .36);
  const width = Math.min(radius * .91, 1.94 / places);
  const pitch = 2 * width + Math.min(.036, .34 / places);
  return Array.from({ length: places }, (_, i) => {
    const held = i < count;
    const start = 2.86 - width - (places - 1 - i) * pitch;
    const x = held ? -1.65 + width + i * pitch : start;
    return { x, start, rx: held ? width : width * .77, ry: held ? radius : radius * .79 };
  });
}
