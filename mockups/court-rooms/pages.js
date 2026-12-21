import './pages.css';
import { title } from './portico';
import { pattern } from './desk';
import { setup, leaders } from './opening';
import { victory, chronicle } from './finale';

let walnut;
export function createPage(key, root, context, build = { title, setup, leaders, victory, chronicle }[key]) {
  if (!walnut) {
    const grain = pattern(1024, 512, ['#592b29', '#8f4231', '#6c3330', '#39212a'], true);
    walnut = 'url(' + grain.image.toDataURL('image/jpeg', 0.95) + ')';
    grain.dispose();
  }
  root.style.setProperty('--walnut', walnut);
  const page = build(root, context);
  root.addEventListener('scroll', context.draw, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (root.hidden || e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    root.querySelector('[data-back]')?.click();
  });
  const press = (e) => {
    if (e.target.closest('button')) context.play();
  };
  root.addEventListener('click', press);
  return page;
}
