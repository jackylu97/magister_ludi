const engravings: Record<string, string> = {
  Sleep: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11z',
  'Cancel Orders': 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M9 9l6 6m0-6-6 6',
  Remove: 'M4 15l10-11 7 6-10 11H9z M10 9l6 6M11 21h10',
  Chop: 'M4 21L17 3M13 8l5-5 4 6-6 6z',
  Fortify: 'M4 5l8-3 8 3v6q-1 7-8 11-7-4-8-11z M12 4v15',
  'Auto-explore': 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M16 7l-2 7-7 3 3-7z',
  'Skip Turn': 'M5 5l10 7-10 7z M19 5v14',
  Pillage: 'M12 2Q11 7 6 12a7 7 0 1 0 12 0l-2-3-1 4z',
  Disband: 'M6 21V3m0 1Q9 1 13 4t7 0v9q-4 3-7 0t-7 0',
  Project: 'M20 9a8 8 0 1 0 0 6M20 3v6h-6',
  Improvement: 'M3 17 12 12l9 5-9 5z M12 12V4m-6 6 6-6 6 6',
  Renewal: 'M12 21V4m-6 6 6-6 6 6M5 17l7-7 7 7',
  Buildings: 'M3 8l9-5 9 5z M6 10v8m6-8v8m6-8v8 M3 20h18',
  Specialists: 'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 21v-2a8 6 0 0 1 16 0v2',
  Faith: 'M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z',
  'Trade routes': 'M2 9h19l-5-5M22 15H3l5 5',
};

/** Tint small line drawings with the ink of their label. */
export function addFieldIcon(label: HTMLElement, name: string): void {
  const path = engravings[name];
  if (!path) return;
  const shape = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="black" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
  label.style.setProperty('--engraving', `url("data:image/svg+xml,${encodeURIComponent(shape)}")`);
  label.dataset.engraving = name;
}
