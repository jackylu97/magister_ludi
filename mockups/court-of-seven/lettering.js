// The captions on the models use the HUD's typefaces and fallback stacks.
// CSS is loaded by the room's entry page, before its module scripts run.
const style = getComputedStyle(document.documentElement);
const face = (name, fallback) => style.getPropertyValue('--face-' + name).trim() || fallback;
export const faces = {
  display: face('display', 'Georgia, serif'),
  name: face('name', 'Georgia, serif'),
  ui: face('ui', 'system-ui, sans-serif'),
  num: face('num', 'ui-monospace, monospace'),
};

// Unlike HTML, a static canvas won't reflow after the fonts arrive. Give the
// preloaded web faces a short head start without blocking offline previews.
export async function prepareLettering() {
  const load = async () => {
    const sheet = document.querySelector('link[href*="fonts.googleapis.com/css"]');
    if (sheet && !sheet.sheet) {
      await new Promise((resolve) => {
        sheet.addEventListener('load', resolve, { once: true });
        sheet.addEventListener('error', resolve, { once: true });
      });
    }
    const captions = [faces.display, faces.name, faces.ui, faces.num];
    await Promise.allSettled([
      ...captions.map((font) => document.fonts.load('16px ' + font, 'A0')),
      document.fonts.load('600 16px ' + faces.name, 'A0'),
      document.fonts.load('600 16px ' + faces.num),
    ]);
  };
  await Promise.race([load(), new Promise((resolve) => setTimeout(resolve, 450))]);
}
