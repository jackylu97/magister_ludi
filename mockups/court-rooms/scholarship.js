// Both rooms are measured in CSS pixels. The books and instruments live on
// the near edge of the desk and the text sits in the same coordinate system.
import { T, anchor, bake, glow } from '../court-of-seven/studio';
import { opaque } from '../hermes-table/paint';
import { pattern } from './desk';
import { interior } from './interior';
import './scholarship.css';

export function writingDesk() {
  const scene = new T.Scene();
  scene.background = new T.Color('#0a102c');
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 1, 5000);
  camera.position.z = 2400;
  const grain = pattern(1536, 768, ['#552321', '#a44a32', '#773831', '#361c2a'], true);
  const wood = opaque(scene, 0, 0, -400, 1, 1, grain);
  function prop(build, tilt) {
    const object = anchor(scene);
    const shadow = glow(object, 0.24, -0.04, -2, 3.2, 0.65, '#110921', 0.85, false);
    const model = anchor(object);
    build(model);
    interior(bake(model));
    model.rotation.x = tilt;
    return (x, y, scale, turn = 0) => {
      object.visible = scale > 0;
      object.position.set(x, -y, 0);
      object.scale.setScalar(scale);
      model.rotation.y = turn;
      shadow.scale.y = 1 + tilt;
    };
  }
  function render(renderer, top = 0) {
    camera.right = innerWidth;
    camera.top = 0;
    camera.bottom = -innerHeight;
    camera.updateProjectionMatrix();
    wood.scale.set(innerWidth, Math.max(1, innerHeight - top), 1);
    wood.position.set(innerWidth / 2, -(innerHeight + top) / 2, -400);
    renderer.render(scene, camera);
  }
  return { scene, prop, render };
}

export function roomMenu(root) {
  const details = root.querySelector('.scholar-menu');
  const own = '#' + root.id;
  for (const link of document.querySelectorAll('#room-controls nav a')) {
    if (link.hash !== own) details.querySelector('nav').append(link.cloneNode(true));
  }
  root.addEventListener('click', (e) => {
    if (!e.target.closest('summary, select')) details.open = false;
  });
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !details.open) return;
      details.open = false;
      details.querySelector('summary').focus();
      e.stopImmediatePropagation();
    },
    true,
  );
}
