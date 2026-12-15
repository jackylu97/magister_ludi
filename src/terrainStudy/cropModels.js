import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

// One indexed tuft per species. Each tile reuses a few tufts at different
// angles. The cross sections close on both sides to keep the plants visible
// from a low angle, from above, and in the shadow map.
function tuft(name) {
  const positions = [], colors = [], indices = [];
  const up = new Vector3(0, 1, 0);
  function point(v, ink) {
    const i = positions.length / 3;
    positions.push(v.x, v.y, v.z);
    colors.push(ink.r, ink.g, ink.b);
    return i;
  }

  // Taper a stroke through a series of points. Its two ends are single
  // vertices. A narrow triangular section makes a folded leaf.
  function stroke(path, rows, across, thickness = 1) {
    let previous;
    const section = new Vector3(), along = new Vector3();
    const side = new Vector3(), crest = new Vector3();
    for (let i = 0; i < path.length; i++) {
      const [, , width, color] = rows[i];
      const ink = new Color(color);
      const ring = [];
      if (i === 0 || i === path.length - 1) {
        ring.push(point(path[i], ink));
      } else {
        along.subVectors(path[i + 1], path[i - 1]).normalize();
        crest.crossVectors(along, across).normalize();
        side.crossVectors(crest, along).normalize();
        for (let j = 0; j < 3; j++) {
          const a = (j / 3 + .25) * Math.PI * 2;
          section.copy(path[i]).addScaledVector(side, Math.cos(a) * width)
            .addScaledVector(crest, Math.sin(a) * width * thickness);
          ring.push(point(section, ink));
        }
      }
      if (previous) for (let j = 0; j < 3; j++) {
        const next = (j + 1) % 3;
        const a = previous[j % previous.length], b = ring[next % ring.length];
        if (previous.length > 1) indices.push(a, previous[next], b);
        if (ring.length > 1) indices.push(a, b, ring[j]);
      }
      previous = ring;
    }
  }
  function fan(angle) {
    const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new Vector3().crossVectors(out, up);
    const at = (r, y) => root.clone().addScaledVector(out, r).addScaledVector(up, y);
    return (rows, thickness) => stroke(rows.map(([r,y]) => at(r,y)),
      rows, across, thickness);
  }
  const root = new Vector3(0, -.026, 0);
  function blade(angle, reach, h, w, color) {
    fan(angle)([[0,0,0,'#385e3f'], [reach*.36,h*.61,w,color],
      [reach,h,0,'#e0d77a']], .26);
  }

  if (name === 'maize') {
    // Broad, alternating leaves curl down at the ends and frame one cob.
    fan(.2)([[0,0,0,'#44723a'], [0,.085,.034,'#659738'],
      [.015,.35,.014,'#b2ba48'],[.02,.45,0,'#ffd664']]);
    for (let i = 0; i < 7; i++) {
      const h = .048 + .035*i, reach = .19 - i*.009;
      fan(i*2.76)([[0,h,0,'#446e28'],[reach*.44,h+.075,.064,'#589935'],
        [reach*.84,h+.087,.051,'#a0c446'],[reach,h+.042,0,'#97ad3b']], .27);
    }
    fan(1.5)([[.008,.14,0,'#879b29'],[.056,.21,.052,'#da7a12'],
      [.088,.28,.045,'#ffbf29'],[.091,.333,0,'#ffe298']]);
    for (let i = 0; i < 3; i++) fan(i*2.1)([[0,.33,0,'#beb14e'],
      [.031,.387,.014,'#ecad43'],[.045,.422,0,'#ffdf8a']]);
  } else {
    const rice = name === 'rice', reeds = name === 'reeds';
    const count = reeds ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const a = i*2.4+.18, draw = fan(a);
      const r = i === 0 ? .015 : .058 + .011*(i%3);
      const h = [1.04,.86,.97,.77][i];
      const straw = reeds ? '#679059' : rice ? '#91c556' : '#e5aa39';
      draw([[0,0,0,'#596933'],[r*.48,h*.132,.016,straw],[r,h*.299,0,straw]]);
      if (rice) {
        // The weight of the grain pulls the top over in a broad arc.
        draw([[r*.68,h*.205,0,'#78ae48'],[r+.008,h*.30,.016,'#aac952'],
          [r+.058,h*.312,.028,'#fff6c4'],[r+.101,h*.266,.029,'#ffdf93'],
          [r+.119,h*.203,0,'#fff2b7']],.78);
      } else if (reeds) {
        draw([[r*.80,h*.237,0,'#678e4a'],[r,h*.275,.021,'#794434'],
          [r+.009,h*.38,.020,'#b85828'],[r+.016,h*.416,0,'#f3ab54']]);
      } else {
        // The lean and amber band below the tip distinguish a ripe ear
        // from the straight, dark head of a reed.
        draw([[r*.65,h*.178,0,'#b56818'],[r,h*.228,.03,'#dd7615'],
          [r+.017,h*.275,.032,'#ffc343'],[r+.033,h*.316,.023,'#f6a127'],
          [r+.06,h*.372,0,'#fff3a7']]);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = i*2.4 + .7;
      const y = [1,.56,.82,.7,.89][i%5];
      blade(a, .101+.038*(i%3), (reeds ? .34 : rice ? .282 : .246)*y,
        reeds ? .029 : .043, reeds ? '#34906c' : rice ? '#56a64c' : '#b68321');
    }
  }

  const g = new BufferGeometry();
  g.name = 'crop-' + name;
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function cropModels() {
  return Object.fromEntries(['wheat','rice','maize','reeds'].map(name => [name,tuft(name)]));
}

// Keep the centre clear for a unit. Some banks cut through the usual patch,
// so try the opposite side if the whole stand would be lost.
const drifts = [
  [[-.49,-.1,.69],[-.4,-.32,.99],[-.26,-.455,.76],[-.04,-.431,1.03],[.127,-.52,.91]],
  [[-.38,-.28,.98],[-.18,-.45,.87],[-.046,-.52,.73],[.258,-.399,1.08],[.405,-.261,.76]],
  [[-.42,-.18,.67],[-.37,-.39,1.01],[-.208,-.38,.95],[-.015,-.535,.89],[.151,-.46,.75]],
];
const compact = [[-.24,0,.66],[0,.03,.78],[.24,0,.62]];
const planted = [-.28,.05,.36].flatMap(z => [-.28,0,.28].map(x => [x,z,.64]));

export function placeCrop({ plantation, front, lumber, rand, plant }) {
  const wild = !plantation && !front;
  const plots = plantation ? planted : front ? compact : drifts[Math.floor(rand(460)*drifts.length)];
  const turn = wild ? .29+(rand(99)-.5)*1.65 : 0;
  const ca = Math.cos(turn), sa = Math.sin(turn);
  const offset = plantation || !front ? 0 : lumber ? .43 : .54;
  let plantedAny = false;
  for (const sign of [1,-1]) {
    for (const [i,[x,z,base]] of plots.entries()) {
      const scale = base*(.93+.14*rand(182+i));
      if (plant(sign*(x*ca-z*sa),sign*(z*ca+x*sa)+offset,scale,rand(i+12)*Math.PI*2)) plantedAny = true;
    }
    if (plantedAny || !wild) break;
  }
}
